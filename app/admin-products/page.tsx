
"use client";

import { useEffect, useRef, useState } from "react";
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

type ImageItem = {
  url?: string;
  file?: File;
  preview: string;
};

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function AdminProductsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [stallId, setStallId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");

  const [imageItems, setImageItems] = useState<ImageItem[]>([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    async function loadPage() {
      const supabase = createClient();

      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        router.replace("/admin/login");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (adminError || !admin) {
        await supabase.auth.signOut();
        router.replace("/admin/login");
        return;
      }

      const { data: stallData, error: stallError } = await supabase
        .from("vendor_registrations")
        .select("id, stall_name")
        .eq("status", "approved")
        .order("stall_name");

      if (stallError) {
        setError(stallError.message);
        setLoading(false);
        return;
      }

      const approvedStalls = stallData || [];
      setStalls(approvedStalls);

      if (approvedStalls.length > 0) {
        setStallId(approvedStalls[0].id);

        const { data: productData, error: productError } =
          await supabase
            .from("products")
            .select(
              "id, stall_id, name, description, price, image_url, image_urls, is_available"
            )
            .in(
              "stall_id",
              approvedStalls.map((stall) => stall.id)
            )
            .order("created_at", { ascending: false });

        if (productError) {
          setError(productError.message);
        } else {
          setProducts(productData || []);
        }
      }

      setLoading(false);
    }

    loadPage();
  }, [router]);

  function clearImageItems() {
    imageItems.forEach((item) => {
      if (item.file && item.preview.startsWith("blob:")) {
        URL.revokeObjectURL(item.preview);
      }
    });

    setImageItems([]);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function resetForm() {
    setName("");
    setDescription("");
    setPrice("");
    clearImageItems();
    setIsAvailable(true);
    setEditingId(null);
    setError("");
  }

  function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) return;

    setError("");
    setMessage("");

    const remainingSlots = MAX_IMAGES - imageItems.length;

    if (files.length > remainingSlots) {
      setError(
        `You can upload only ${MAX_IMAGES} images per product. You can add ${remainingSlots} more.`
      );
      event.target.value = "";
      return;
    }

    const invalidFile = files.find(
      (file) => !file.type.startsWith("image/")
    );

    if (invalidFile) {
      setError("Please select valid image files only.");
      event.target.value = "";
      return;
    }

    const oversizedFile = files.find(
      (file) => file.size > MAX_IMAGE_SIZE
    );

    if (oversizedFile) {
      setError("Each image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const newItems: ImageItem[] = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));

    setImageItems((current) => [...current, ...newItems]);

    event.target.value = "";
  }

  function removeImage(index: number) {
    setImageItems((current) => {
      const item = current[index];

      if (item?.file && item.preview.startsWith("blob:")) {
        URL.revokeObjectURL(item.preview);
      }

      return current.filter((_, i) => i !== index);
    });

    setError("");
  }

  function editProduct(product: Product) {
    clearImageItems();

    const existingImages =
      product.image_urls && product.image_urls.length > 0
        ? product.image_urls
        : product.image_url
        ? [product.image_url]
        : [];

    setImageItems(
      existingImages.slice(0, MAX_IMAGES).map((url) => ({
        url,
        preview: url,
      }))
    );

    setEditingId(product.id);
    setStallId(product.stall_id);
    setName(product.name);
    setDescription(product.description);
    setPrice(String(product.price));
    setIsAvailable(product.is_available);
    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadProductImages(): Promise<string[]> {
    const supabase = createClient();
    const uploadedUrls: string[] = [];

    for (const item of imageItems) {
      if (item.file) {
        const file = item.file;

        const extension =
          file.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath =
          `${stallId}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type,
          });

        if (uploadError) {
          throw new Error(
            "Image upload failed: " + uploadError.message
          );
        }

        const { data } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        uploadedUrls.push(data.publicUrl);
      } else if (item.url) {
        uploadedUrls.push(item.url);
      }
    }

    return uploadedUrls;
  }

  async function saveProduct(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    const supabase = createClient();
    const numericPrice = Number(price);

    if (!name.trim() || !stallId || !price.trim()) {
      setError("Please fill in all required fields.");
      setSaving(false);
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Please enter a valid price.");
      setSaving(false);
      return;
    }

    try {
      const uploadedImageUrls = await uploadProductImages();

      const productDetails = {
        stall_id: stallId,
        name: name.trim(),
        description: description.trim(),
        price: numericPrice,
        image_urls: uploadedImageUrls,
        image_url: uploadedImageUrls[0] || null,
        is_available: isAvailable,
      };

      const result = editingId
        ? await supabase
            .from("products")
            .update(productDetails)
            .eq("id", editingId)
        : await supabase
            .from("products")
            .insert(productDetails);

      if (result.error) {
        throw new Error(result.error.message);
      }

      const successMessage = editingId
        ? "Product updated successfully!"
        : "Product added successfully!";

      resetForm();

      const { data, error: fetchError } = await supabase
        .from("products")
        .select(
          "id, stall_id, name, description, price, image_url, image_urls, is_available"
        )
        .in("stall_id", stalls.map((stall) => stall.id))
        .order("created_at", { ascending: false });

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setProducts(data || []);
      }

      setMessage(successMessage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the product."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(productId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const supabase = createClient();

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setProducts((current) =>
      current.filter((product) => product.id !== productId)
    );

    if (editingId === productId) {
      resetForm();
    }

    setMessage("Product deleted successfully!");
  }

  async function toggleAvailability(product: Product) {
    const supabase = createClient();

    const { error: updateError } = await supabase
      .from("products")
      .update({ is_available: !product.is_available })
      .eq("id", product.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setProducts((current) =>
      current.map((item) =>
        item.id === product.id
          ? { ...item, is_available: !item.is_available }
          : item
      )
    );
  }

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Checking admin access...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 [color-scheme:light]">
      <header className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap justify-between items-center gap-4">
          <div>
            <a href="/admin/dashboard" className="text-sm text-indigo-600">
              ← Back to Dashboard
            </a>

            <h1 className="text-2xl font-bold mt-2">
              Product Management
            </h1>

            <p className="text-sm text-gray-500">
              Manage products across approved campus stalls.
            </p>
          </div>

          <button
            onClick={logout}
            className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-gray-100"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-10">
        {message && (
          <div className="mb-5 rounded-lg bg-green-50 p-4 text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            {editingId ? "Edit Product" : "Add New Product"}
          </h2>

          {stalls.length === 0 ? (
            <p className="mt-5 text-gray-600">
              No approved stalls available. Approve a vendor application
              before adding products.
            </p>
          ) : (
            <form onSubmit={saveProduct} className="mt-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Select Stall *
                </label>

                <select
                  value={stallId}
                  onChange={(e) => setStallId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900"
                >
                  {stalls.map((stall) => (
                    <option key={stall.id} value={stall.id}>
                      {stall.stall_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Product Name *
                </label>

                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Example: Classic Veg Burger"
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Description
                </label>

                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your product..."
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Price (₹) *
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  placeholder="Example: 99"
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Product Images (Maximum 3)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={imageItems.length >= MAX_IMAGES}
                  onChange={handleImageChange}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50"
                />

                <p className="mt-2 text-xs text-gray-500">
                  Select up to 3 images. JPG, PNG, WEBP and other image
                  formats are supported. Maximum 5 MB per image.
                </p>

                <p className="mt-2 text-sm font-semibold text-indigo-700">
                  {imageItems.length} / 3 images selected
                </p>

                {imageItems.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {imageItems.map((item, index) => (
                      <div key={`${item.preview}-${index}`}>
                        <img
                          src={item.preview}
                          alt={`Product image ${index + 1}`}
                          className="h-36 w-full rounded-xl border object-cover"
                        />

                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="mt-2 w-full rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        >
                          Remove Image
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="h-4 w-4"
                />

                <span className="text-sm font-medium">
                  Product is available
                </span>
              </label>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Product"
                    : "Add Product"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border px-6 py-3 font-semibold hover:bg-gray-100"
                  >
                    Cancel Editing
                  </button>
                )}
              </div>
            </form>
          )}
        </section>

        <section className="mt-10">
          <div className="flex justify-between items-center gap-4 mb-5">
            <h2 className="text-2xl font-bold">
              Existing Products
            </h2>

            <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
              {products.length} Products
            </span>
          </div>

          {products.length === 0 ? (
            <div className="rounded-2xl border bg-white p-8 text-center">
              <p className="text-gray-600">
                No products have been added yet.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const stall = stalls.find(
                  (item) => item.id === product.stall_id
                );

                const productImages =
                  product.image_urls && product.image_urls.length > 0
                    ? product.image_urls
                    : product.image_url
                    ? [product.image_url]
                    : [];

                return (
                  <article
                    key={product.id}
                    className="rounded-2xl border bg-white p-5 shadow-sm"
                  >
                    {productImages.length > 0 && (
                      <div className="mb-4 grid grid-cols-2 gap-2">
                        {productImages.map((url, index) => (
                          <img
                            key={`${url}-${index}`}
                            src={url}
                            alt={`${product.name} image ${index + 1}`}
                            className={`h-36 w-full rounded-xl object-cover ${
                              productImages.length === 1
                                ? "col-span-2"
                                : ""
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    <p className="text-xs font-semibold text-indigo-600">
                      {stall?.stall_name || "Campus Stall"}
                    </p>

                    <h3 className="mt-2 text-lg font-bold">
                      {product.name}
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      {product.description}
                    </p>

                    <p className="mt-3 text-xl font-black">
                      ₹{Number(product.price).toFixed(2)}
                    </p>

                    <p
                      className={`mt-2 text-sm font-semibold ${
                        product.is_available
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {product.is_available
                        ? "Available"
                        : "Unavailable"}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        onClick={() => editProduct(product)}
                        className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => toggleAvailability(product)}
                        className="rounded-lg bg-gray-100 px-3 py-2 text-sm font-semibold hover:bg-gray-200"
                      >
                        {product.is_available
                          ? "Mark Unavailable"
                          : "Mark Available"}
                      </button>

                      <button
                        onClick={() => deleteProduct(product.id)}
                        className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
