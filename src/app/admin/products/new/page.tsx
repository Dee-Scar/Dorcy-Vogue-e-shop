"use client";

import React, { useState, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import MobileMenuButton from "@/components/admin/MobileMenuButton";
import { ArrowLeft, ImagePlus, X, Loader2, Globe } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const FALLBACK_CATEGORIES = ["Jeans", "Dresses", "Bags", "Tops", "Slides", "Two Piece Sets"];

function ProductForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = searchParams.get("id");

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [sizeInput, setSizeInput] = useState("");
  const [colorInput, setColorInput] = useState("");
  const [status, setStatus] = useState("Active");
  const [images, setImages] = useState<string[]>([]);
  const [dbCategories, setDbCategories] = useState<string[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [videoUrl, setVideoUrl] = useState("");
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(!!productId);
  const [saving, setSaving] = useState(false);
  // "save" = save with the chosen status; "publish" = save AND force it live (Active).
  const [savingMode, setSavingMode] = useState<"save" | "publish" | null>(null);
  const publishRef = useRef(false);

  useEffect(() => {
    // Fetch categories from the database
    async function fetchCategories() {
      const { data } = await supabase
        .from("categories")
        .select("name")
        .eq("status", "Active")
        .order("name");
      if (data) setDbCategories(data.map(c => c.name));
    }
    fetchCategories();

    if (productId) {
      async function fetchProduct() {
        try {
          const { data, error } = await supabase
            .from("products")
            .select("*")
            .eq("id", productId)
            .single();

          if (error) throw error;

          if (data) {
            setName(data.name || "");
            setDescription(data.description || "");
            setPrice(data.price?.toString() || "");
            setCategory(data.category || "");
            setStock(data.stock?.toString() || "");
            setStatus(data.status || "Active");
            setComparePrice(data.compare_price?.toString() || "");
            setSelectedSizes(data.sizes || []);
            setSelectedColors(data.colors || []);
            setImages(data.images || [data.image].filter(Boolean));
            setVideoUrl(data.video_url || "");
          }
        } catch (err) {
          console.error("Error fetching product:", err);
        } finally {
          setLoading(false);
        }
      }
      fetchProduct();
    }
  }, [productId]);

  const addSize = () => {
    const val = sizeInput.trim();
    if (!val) return;
    setSelectedSizes((prev) => (prev.includes(val) ? prev : [...prev, val]));
    setSizeInput("");
  };

  const removeSize = (size: string) =>
    setSelectedSizes((prev) => prev.filter((s) => s !== size));

  const addColor = () => {
    const val = colorInput.trim();
    if (!val) return;
    setSelectedColors((prev) => (prev.includes(val) ? prev : [...prev, val]));
    setColorInput("");
  };

  const removeColor = (color: string) =>
    setSelectedColors((prev) => prev.filter((c) => c !== color));

  // Compress image before upload to reduce bandwidth usage (prevents hitting Supabase egress limits)
  const compressImageFile = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file); // Fallback if canvas not supported
            return;
          }
          
          // Resize to max 1200px width
          const maxWidth = 1200;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          canvas.width = Math.floor(img.width * scale);
          canvas.height = Math.floor(img.height * scale);
          
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                const compressedFile = new File([blob], file.name.replace(/\.\w+$/, '.webp'), { 
                  type: 'image/webp',
                  lastModified: Date.now() 
                });
                console.log(`Compressed ${file.name}: ${(file.size/1024).toFixed(0)}KB → ${(blob.size/1024).toFixed(0)}KB`);
                resolve(compressedFile);
              } else {
                resolve(file); // Fallback to original
              }
            },
            'image/webp',
            0.80 // 80% quality - good balance of quality vs size
          );
        };
        img.onerror = () => resolve(file); // Fallback on error
        img.src = e.target?.result as string;
      };
      reader.onerror = () => resolve(file); // Fallback on error
      reader.readAsDataURL(file);
    });
  };

  // Upload the file DIRECTLY to Supabase Storage using a signed upload token.
  // The file never passes through the Vercel serverless function, so we avoid
  // Vercel's ~4.5MB request-body limit ("Request Entity Too Large").
  const uploadToStorage = async (bucket: string, file: File): Promise<string> => {
    const ext = file.name.split(".").pop() || "bin";
    const signRes = await fetch("/api/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bucket, ext }),
    });
    const sign = await signRes.json();
    if (!signRes.ok) throw new Error(sign.error || "Could not start upload");

    const { error } = await supabase.storage
      .from(bucket)
      .uploadToSignedUrl(sign.path, sign.token, file, { contentType: file.type });
    if (error) throw new Error(error.message);

    return sign.publicUrl as string;
  };

  // Upload images to Supabase Storage (returns public URLs, not base64) so the
  // catalogue stays lightweight and loads fast.
  const handleImageFiles = async (files: FileList | null) => {
    if (!files) return;
    const slots = 4 - images.length;
    if (slots <= 0) return;
    const toUpload = Array.from(files).slice(0, slots);

    setUploadingImage(true);
    try {
      for (const file of toUpload) {
        if (!file.type.startsWith("image/")) continue;
        
        // Compress image before upload to reduce bandwidth costs
        const compressed = await compressImageFile(file);
        
        if (compressed.size > 10 * 1024 * 1024) {
          alert(`"${file.name}" is larger than 10MB even after compression and was skipped.`);
          continue;
        }
        
        // Show user the size savings
        if (file.size !== compressed.size) {
          const savings = Math.round((1 - compressed.size / file.size) * 100);
          console.log(`Reduced ${file.name} by ${savings}%`);
        }
        
        const url = await uploadToStorage("product-images", compressed);
        setImages((prev) => [...prev, url].slice(0, 4));
      }
    } catch (err) {
      console.error("Error uploading image:", err);
      alert(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleImageFiles(e.dataTransfer.files);
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      alert("Please upload a valid video file.");
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      alert("Video is larger than 100MB. Please upload a shorter/compressed clip.");
      return;
    }

    setUploadingVideo(true);
    try {
      const url = await uploadToStorage("product-videos", file);
      setVideoUrl(url);
    } catch (err) {
      console.error("Error uploading video:", err);
      alert(err instanceof Error ? err.message : "Failed to upload video.");
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Was this triggered by the "Publish" button? If so, force the product live.
    const publishing = publishRef.current;
    publishRef.current = false;
    const effectiveStatus = publishing ? "Active" : status;
    if (publishing) setStatus("Active");

    setSaving(true);
    setSavingMode(publishing ? "publish" : "save");

    // Auto-capture any size/colour still typed in the input boxes but not yet
    // added as a chip, so a forgotten Enter/Add press doesn't lose the value.
    const pendingSize = sizeInput.trim();
    const pendingColor = colorInput.trim();
    const finalSizes =
      pendingSize && !selectedSizes.includes(pendingSize)
        ? [...selectedSizes, pendingSize]
        : selectedSizes;
    const finalColors =
      pendingColor && !selectedColors.includes(pendingColor)
        ? [...selectedColors, pendingColor]
        : selectedColors;

    try {
      const productData = {
        id: productId || `p${Date.now()}`,
        name,
        description,
        price: Number(price) || 0,
        compare_price: comparePrice ? Number(comparePrice) : null,
        category,
        stock: Number(stock) || 0,
        status: effectiveStatus,
        sizes: finalSizes,
        colors: finalColors,
        image: images[0] || "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80",
        images: images,
        video_url: videoUrl || null,
      };

      const save = (payload: typeof productData | Omit<typeof productData, "video_url">) =>
        productId
          ? supabase.from("products").update(payload).eq("id", productId)
          : supabase.from("products").insert(payload);

      let { error } = await save(productData);

      // If the `video_url` column hasn't been added to the table yet, retry
      // without it so the rest of the product still saves.
      if (error && /video_url/i.test(error.message)) {
        const { video_url, ...rest } = productData;
        const retry = await save(rest);
        error = retry.error;
        if (!error && videoUrl) {
          alert("Product saved, but the video could not be stored because the 'video_url' column is missing. Run the provided SQL migration to enable product videos.");
        }
      }

      if (error) throw error;

      // Silently revalidate customer-facing pages
      fetch("/api/revalidate", { method: "POST" }).catch(() => {});

      alert(publishing ? "Product published live! It is now visible on the shop." : "Product saved successfully!");
      router.push("/admin/products");
    } catch (err) {
      console.error("Error saving product:", err);
      alert("Failed to save product: " + (err instanceof Error ? err.message : "unknown error"));
    } finally {
      setSaving(false);
      setSavingMode(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9956A]" />
      </div>
    );
  }

  return (
    <>
      <header className="py-3 sm:h-16 bg-white border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 sm:px-8 flex-shrink-0 gap-3 sm:gap-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <MobileMenuButton />
          <Link
            href="/admin/products"
            className="p-1.5 text-[#8C8682] hover:text-[#1C1512] hover:bg-[#FAF7F2] rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-sans text-lg sm:text-xl font-semibold text-[#1C1512] truncate max-w-[200px] sm:max-w-none">
            {productId ? "Edit Product" : "Add New Product"}
          </h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <Link
            href="/admin/products"
            className="flex-1 sm:flex-none text-center px-4 sm:px-5 py-2 bg-white border border-gray-200 hover:border-gray-300 text-[#1C1512] text-sm font-semibold font-sans rounded-xl transition-colors"
          >
            Cancel
          </Link>
          <button
            form="product-form"
            type="submit"
            onClick={() => { publishRef.current = false; }}
            disabled={saving}
            className="flex flex-1 sm:flex-none items-center justify-center gap-2 px-4 sm:px-5 py-2 bg-[#C9956A] hover:bg-[#A87A52] text-white text-sm font-semibold font-sans rounded-xl transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            {saving && savingMode === "save" ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Product
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-8">
        <form id="product-form" onSubmit={handleSave}>
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6">
            {/* Left Column */}
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
                <h2 className="font-sans text-base font-semibold text-[#1C1512]">Basic Information</h2>

                {/* Product Name */}
                <div className="space-y-1.5">
                  <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                    Product Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter product name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                    Description
                  </label>
                  <textarea
                    placeholder="Enter product description..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    required
                    className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors resize-none"
                  />
                </div>

                {/* Price Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                      Price (₦)
                    </label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      min="0"
                      step="0.01"
                      required
                      className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                      Compare at Price (₦)
                    </label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={comparePrice}
                      onChange={(e) => setComparePrice(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                    />
                  </div>
                </div>

                {/* Category & Stock Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors appearance-none cursor-pointer"
                    >
                      <option value="">Select category...</option>
                      {(dbCategories.length > 0 ? dbCategories : FALLBACK_CATEGORIES).map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                      Stock Quantity
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      min="0"
                      required
                      className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Variants */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
                <h2 className="font-sans text-base font-semibold text-[#1C1512]">Variants</h2>

                {/* Sizes */}
                <div className="space-y-2.5">
                  <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                    Available Sizes
                  </label>
                  <p className="font-sans text-[11px] text-[#8C8682] -mt-1">
                    Type any size (e.g. <span className="font-semibold">S, M, 42, 8.5</span>) and press Enter or Add.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={sizeInput}
                      onChange={(e) => setSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSize();
                        }
                      }}
                      placeholder="Enter a size..."
                      className="flex-1 px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={addSize}
                      className="px-4 py-2.5 bg-[#1C1007] hover:bg-[#2E1E0F] text-white text-sm font-semibold font-sans rounded-xl transition-colors cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {selectedSizes.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      {selectedSizes.map((size) => (
                        <span
                          key={size}
                          className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-lg bg-[#C9956A] text-white text-sm font-semibold font-sans"
                        >
                          {size}
                          <button
                            type="button"
                            onClick={() => removeSize(size)}
                            className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Colors */}
                <div className="space-y-2.5">
                  <label className="block font-sans text-xs font-semibold text-[#1C1512] uppercase tracking-wider">
                    Available Colors
                  </label>
                  <p className="font-sans text-[11px] text-[#8C8682] -mt-1">
                    Type any colour name or code (e.g. <span className="font-semibold">Wine Red, #722F37, 01</span>) and press Enter or Add.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={colorInput}
                      onChange={(e) => setColorInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addColor();
                        }
                      }}
                      placeholder="Enter a colour..."
                      className="flex-1 px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={addColor}
                      className="px-4 py-2.5 bg-[#1C1007] hover:bg-[#2E1E0F] text-white text-sm font-semibold font-sans rounded-xl transition-colors cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {selectedColors.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      {selectedColors.map((color) => (
                        <span
                          key={color}
                          className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-lg bg-white border border-gray-200 text-[#1C1512] text-sm font-semibold font-sans"
                        >
                          {color}
                          <button
                            type="button"
                            onClick={() => removeColor(color)}
                            className="hover:bg-gray-100 rounded-full p-0.5 cursor-pointer text-[#8C8682]"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-5">
              {/* Product Images */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                <h2 className="font-sans text-base font-semibold text-[#1C1512]">Product Images</h2>

                {/* Upload Area */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => { if (!uploadingImage) fileInputRef.current?.click(); }}
                  className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    isDragging
                      ? "border-[#C9956A] bg-[#FAF7F2]"
                      : "border-gray-200 hover:border-[#C9956A] hover:bg-[#FAF7F2]/50"
                  }`}
                >
                  {uploadingImage ? (
                    <>
                      <Loader2 className="h-7 w-7 animate-spin text-[#C9956A]" />
                      <p className="font-sans text-xs text-[#8C8682] text-center leading-relaxed">
                        Uploading image...
                      </p>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-7 w-7 text-[#8C8682]" />
                      <p className="font-sans text-xs text-[#8C8682] text-center leading-relaxed">
                        Click or drag to upload<br />
                        <span className="text-[10px]">JPG, PNG up to 5MB</span>
                      </p>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleImageFiles(e.target.files)}
                    disabled={uploadingImage}
                  />
                </div>

                {/* Thumbnails */}
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-lg bg-[#FAF7F2] border border-gray-200 overflow-hidden relative"
                    >
                      {images[i] ? (
                        <>
                          <img src={images[i]} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 rounded-full flex items-center justify-center cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5 text-white" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Product Video */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-sans text-base font-semibold text-[#1C1512]">Product Video</h2>
                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoUrl("")}
                      className="text-xs text-red-500 hover:text-red-700 font-sans font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <X className="h-3 w-3" /> Remove
                    </button>
                  )}
                </div>

                {videoUrl ? (
                  <div className="rounded-xl overflow-hidden border border-gray-200 aspect-video bg-black relative">
                    <video
                      src={videoUrl}
                      controls
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    onClick={() => videoInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                      uploadingVideo
                        ? "border-gray-200 bg-[#FAF7F2]"
                        : "border-gray-200 hover:border-[#C9956A] hover:bg-[#FAF7F2]/50"
                    }`}
                  >
                    {uploadingVideo ? (
                      <>
                        <Loader2 className="h-7 w-7 animate-spin text-[#C9956A]" />
                        <p className="font-sans text-xs text-[#8C8682] text-center leading-relaxed">
                          Uploading video...
                        </p>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="h-7 w-7 text-[#8C8682]" />
                        <p className="font-sans text-xs text-[#8C8682] text-center leading-relaxed">
                          Click to upload product video<br />
                          <span className="text-[10px]">MP4, MOV up to 100MB</span>
                        </p>
                      </>
                    )}
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={handleVideoFile}
                      disabled={uploadingVideo}
                    />
                  </div>
                )}
              </div>

              {/* Status */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <h2 className="font-sans text-base font-semibold text-[#1C1512]">Status</h2>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FAF7F2] border border-gray-200 rounded-xl text-sm font-sans focus:outline-none focus:border-[#C9956A] transition-colors appearance-none cursor-pointer"
                >
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Out of Stock">Out of Stock</option>
                </select>
              </div>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}

export default function AddNewProductPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <Suspense fallback={<div className="p-8 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#C9956A]" /></div>}>
        <ProductForm />
      </Suspense>
    </div>
  );
}
