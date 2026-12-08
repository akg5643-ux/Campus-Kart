
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Stall = {
  id: string;
  stall_name: string;
};

type Product = {
  id: string;
  stall_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  image_urls: string[] | null;
  is_available: boolean;
};

export default function VendorProductsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [stall, setStall] = useState<Stall | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [available, setAvailable] = useState(true);

  const [files, setFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function initialize() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/vendor/login");
          return;
        }

        setUserId(user.id);

        const { data, error: stallError } = await supabase
          .from("vendor_registrations")
          .select("id, stall_name")
          .eq("vendor_user_id", user.id)
          .eq("status", "approved")
          .maybeSingle();

        if (stallError) throw stallError;

        if (!data) {
          setError(
            "You must connect an approved stall before adding products."
          );
          return;
        }

        setStall(data);
        await fetchProducts(data.id);
      } catch (err) {
        console.error(err);
        setError("Unable to load your stall.");
      } finally {
        setLoading(false);
      }
    }

    void initialize();
  }, []);

  async function fetchProducts(stallId: string) {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, stall_id, name, description, price, image_url, image_urls, is_available"
      )
      .eq("stall_id", stallId)
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
      return;
    }

    setProducts(data || []);
  }

  function resetForm() {
    setName("");
    setDescription("");
    setPrice("");
    setAvailable(true);
    setFiles([]);
    setExistingImages([]);
    setEditingId(null);
    setFileInputKey((key) => key + 1);
  }

  function handleFiles(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selected = Array.from(event.target.files || []);

    setError("");

    if (existingImages.length + selected.length > 3) {
      setError("You can upload a maximum of 3 images.");
      event.target.value = "";
      setFiles([]);
      return;
    }

    if (
      selected.some(
        (file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
    ) {
      setError("Please select JPG, PNG or WebP images.");
      event.target.value = "";
      setFiles([]);
      return;
    }

    if (
      selected.some(
        (file) => file.size > 5 * 1024 * 1024
      )
    ) {
      setError("Each image must be smaller than 5 MB.");
      event.target.value = "";
      setFiles([]);
      return;
    }

    setFiles(selected);
  }

  async function uploadImages(
    uploadedPaths: string[]
  ): Promise<string[]> {
    const urls: string[] = [];

    for (const file of files) {
      const extension =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
          ? "webp"
          : "jpg";

      const path =
        `${userId}/${crypto.randomUUID()}.${extension}`;

      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (error) throw error;

      uploadedPaths.push(path);

      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(path);

      urls.push(data.publicUrl);
    }

    return urls;
  }

  async function saveProduct(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!stall || !userId || saving) return;

    setError("");
    setMessage("");

    const numericPrice = Number(price);

    if (
      !name.trim() ||
      !description.trim() ||
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0
    ) {
      setError("Enter valid product details and price.");
      return;
    }

    if (existingImages.length + files.length > 3) {
      setError("A maximum of 3 images is allowed.");
      return;
    }

    setSaving(true);

    const uploadedPaths: string[] = [];
    let productSaved = false;

    try {
      const newImages = await uploadImages(uploadedPaths);

      const allImages = [
        ...existingImages,
        ...newImages,
      ];

      const payload = {
        stall_id: stall.id,
        name: name.trim(),
        description: description.trim(),
        price: numericPrice,
        image_url: allImages[0] || null,
        image_urls: allImages,
        is_available: available,
      };

      if (editingId) {
        const { error, data } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingId)
          .eq("stall_id", stall.id)
          .select("id")
          .single();

        if (error) throw error;
        if (!data) throw new Error("Product not updated.");

        productSaved = true;
        setMessage("Product updated successfully.");
      } else {
        const { error } = await supabase
          .from("products")
          .insert(payload);

        if (error) throw error;

        productSaved = true;
        setMessage("Product added successfully.");
      }

      resetForm();
      await fetchProducts(stall.id);
    } catch (err) {
      console.error(err);

      if (!productSaved && uploadedPaths.length > 0) {
        await supabase.storage
          .from("product-images")
          .remove(uploadedPaths);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save product. Please check the database permissions."
      );
    } finally {
      setSaving(false);
    }
  }

  function editProduct(product: Product) {
    setEditingId(product.id);
    setName(product.name);
    setDescription(product.description || "");
    setPrice(String(product.price));
    setAvailable(product.is_available);

    setExistingImages(
      product.image_urls?.length
        ? product.image_urls
        : product.image_url
        ? [product.image_url]
        : []
    );

    setFiles([]);
    setFileInputKey((key) => key + 1);
    setError("");
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function toggleAvailability(product: Product) {
    if (!stall || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("products")
        .update({
          is_available: !product.is_available,
        })
        .eq("id", product.id)
        .eq("stall_id", stall.id)
        .select("id")
        .single();

      if (error) throw error;

      setMessage("Product availability updated.");
      await fetchProducts(stall.id);
    } catch (err) {
      console.error(err);
      setError("Unable to update product availability.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!stall || saving) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id)
        .eq("stall_id", stall.id)
        .select("id")
        .single();

      if (error) throw error;

      if (editingId === product.id) {
        resetForm();
      }

      setMessage("Product deleted successfully.");
      await fetchProducts(stall.id);
    } catch (err) {
      console.error(err);

      setError(
        "Unable to delete this product. If it is linked to existing orders, mark it unavailable instead."
      );
    } finally {
      setSaving(false);
    }
  }

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount);

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600">
          Loading your products...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">

      {/* HEADER */}

      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">

          <div>
            <h1 className="text-xl font-black">
              CampusKart
              <span className="text-orange-600">
                2026
              </span>
            </h1>

            <p className="text-xs text-gray-500">
              Vendor Product Management
            </p>
          </div>

          <button
            onClick={() =>
              router.push("/vendor/dashboard")
            }
            className="rounded-xl border px-4 py-3 text-sm font-semibold hover:bg-gray-100"
          >
            ← Dashboard
          </button>

        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-8">

        <p className="text-sm font-bold text-orange-600">
          VENDOR CONTROL CENTER
        </p>

        <h2 className="mt-2 text-3xl font-black">
          Manage Your Products
        </h2>

        {stall && (
          <p className="mt-2 text-gray-500">
            Managing products for {stall.stall_name}
          </p>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {!stall ? (

          <div className="mt-6 rounded-2xl border bg-white p-8 text-center">

            <h3 className="text-xl font-bold">
              No Approved Stall Connected
            </h3>

            <p className="mt-3 text-gray-500">
              Register your stall and obtain admin approval
              before managing products.
            </p>

            <button
              onClick={() =>
                router.push("/vendor/dashboard")
              }
              className="mt-6 rounded-xl bg-orange-600 px-6 py-3 font-bold text-white"
            >
              Return to Dashboard
            </button>

          </div>

        ) : (

          <>

            {/* PRODUCT STATISTICS */}

            <div className="mt-6 grid grid-cols-3 gap-3">

              <div className="rounded-2xl border bg-white p-4">
                <p className="text-sm text-gray-500">
                  Total Products
                </p>
                <p className="mt-2 text-3xl font-black">
                  {products.length}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-4">
                <p className="text-sm text-gray-500">
                  Available
                </p>
                <p className="mt-2 text-3xl font-black text-green-700">
                  {
                    products.filter(
                      (p) => p.is_available
                    ).length
                  }
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-4">
                <p className="text-sm text-gray-500">
                  Unavailable
                </p>
                <p className="mt-2 text-3xl font-black text-orange-600">
                  {
                    products.filter(
                      (p) => !p.is_available
                    ).length
                  }
                </p>
              </div>

            </div>

            {/* ADD / EDIT PRODUCT */}

            <div className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">

              <h3 className="text-2xl font-black">
                {editingId
                  ? "Edit Product"
                  : "Add New Product"}
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Products do not require additional admin
                approval.
              </p>

              <form
                onSubmit={saveProduct}
                className="mt-6 space-y-5"
              >

                <fieldset disabled={saving} className="space-y-5">

                  <div>
                    <label className="text-sm font-bold">
                      Product Name
                    </label>

                    <input
                      required
                      value={name}
                      onChange={(e) =>
                        setName(e.target.value)
                      }
                      placeholder="e.g. Cheese Burger"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold">
                      Product Description
                    </label>

                    <textarea
                      required
                      rows={4}
                      value={description}
                      onChange={(e) =>
                        setDescription(e.target.value)
                      }
                      placeholder="Describe your product..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold">
                      Price (₹)
                    </label>

                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={price}
                      onChange={(e) =>
                        setPrice(e.target.value)
                      }
                      placeholder="Enter selling price"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold">
                      Product Images
                    </label>

                    <p className="mt-1 text-xs text-gray-500">
                      Maximum 3 images. Up to 5 MB each.
                    </p>

                    {existingImages.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-3">

                        {existingImages.map((url, index) => (
                          <div
                            key={`${url}-${index}`}
                            className="relative"
                          >
                            <img
                              src={url}
                              alt="Product image"
                              className="h-24 w-24 rounded-xl object-cover"
                            />

                            <button
                              type="button"
                              onClick={() =>
                                setExistingImages(
                                  (current) =>
                                    current.filter(
                                      (_, i) => i !== index
                                    )
                                )
                              }
                              className="absolute right-1 top-1 rounded-full bg-red-600 px-2 py-1 text-xs text-white"
                            >
                              ×
                            </button>
                          </div>
                        ))}

                      </div>
                    )}

                    <input
                      key={fileInputKey}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleFiles}
                      className={inputClass}
                    />

                    {files.length > 0 && (
                      <p className="mt-2 text-sm text-green-700">
                        {files.length} new image(s) selected
                      </p>
                    )}

                  </div>

                  <label className="flex items-center gap-3">

                    <input
                      type="checkbox"
                      checked={available}
                      onChange={(e) =>
                        setAvailable(e.target.checked)
                      }
                      className="h-5 w-5 accent-orange-600"
                    />

                    <span className="text-sm font-semibold">
                      Available for purchase
                    </span>

                  </label>

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-orange-600 px-7 py-3 font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                    >
                      {saving
                        ? "Saving..."
                        : editingId
                        ? "Update Product"
                        : "+ Add Product"}
                    </button>

                    {editingId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="rounded-xl border px-6 py-3 font-bold hover:bg-gray-100"
                      >
                        Cancel
                      </button>
                    )}

                  </div>

                </fieldset>

              </form>

            </div>

            {/* PRODUCT LIST */}

            <div className="mt-10">

              <h3 className="text-2xl font-black">
                My Products
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                View and manage your stall's products.
              </p>

              {products.length === 0 ? (

                <div className="mt-6 rounded-2xl border border-dashed bg-white p-12 text-center">

                  <div className="text-5xl">📦</div>

                  <h4 className="mt-4 text-lg font-bold">
                    No Products Yet
                  </h4>

                  <p className="mt-2 text-gray-500">
                    Add your first product using the form above.
                  </p>

                </div>

              ) : (

                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

                  {products.map((product) => (

                    <article
                      key={product.id}
                      className="overflow-hidden rounded-2xl border bg-white shadow-sm"
                    >

                      <div className="relative flex h-48 items-center justify-center bg-orange-50">

                        {product.image_url ||
                        product.image_urls?.[0] ? (

                          <img
                            src={
                              product.image_url ||
                              product.image_urls?.[0] ||
                              ""
                            }
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />

                        ) : (

                          <span className="text-6xl">
                            📦
                          </span>

                        )}

                        <span
                          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${
                            product.is_available
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {product.is_available
                            ? "Available"
                            : "Unavailable"}
                        </span>

                      </div>

                      <div className="p-5">

                        <h4 className="text-lg font-black">
                          {product.name}
                        </h4>

                        <p className="mt-2 text-xl font-black text-orange-600">
                          {formatPrice(Number(product.price))}
                        </p>

                        <p className="mt-3 text-sm leading-6 text-gray-500">
                          {product.description}
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-2">

                          <button
                            disabled={saving}
                            onClick={() =>
                              editProduct(product)
                            }
                            className="rounded-xl border px-4 py-3 text-sm font-bold hover:bg-gray-100 disabled:opacity-50"
                          >
                            Edit
                          </button>

                          <button
                            disabled={saving}
                            onClick={() =>
                              deleteProduct(product)
                            }
                            className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Delete
                          </button>

                        </div>

                        <button
                          disabled={saving}
                          onClick={() =>
                            toggleAvailability(product)
                          }
                          className="mt-3 w-full rounded-xl bg-gray-900 px-4 py-3 text-sm font-bold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          {product.is_available
                            ? "Mark Unavailable"
                            : "Mark Available"}
                        </button>

                      </div>

                    </article>

                  ))}

                </div>

              )}

            </div>

          </>

        )}

      </section>

    </main>
  );
}
