"use client";

import { useState, useEffect } from "react";
import TabNavigation from "./TabNavigation";

interface CategoryData {
  id: string;
  name: string;
  classification: string;
  image: string;
  product_count: number;
  created_at: string;
  updated_at: string;
}

interface EditingCategory {
  id: string;
  name: string;
}

interface CategoryPageProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function CategoryPage({ activeTab, onTabChange }: CategoryPageProps) {
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [editingCategory, setEditingCategory] = useState<EditingCategory | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCategory, setNewCategory] = useState({
    name: "",
    classification: "",
    image: ""
  });

  const [errors, setErrors] = useState<{[key: string]: string}>({});

  const classifications = [
    "Makanan",
    "Minuman", 
    "Bahan Baku",
    "Elektronik",
    "Fashion",
    "Kesehatan",
    "Lainnya"
  ];

  // Fetch categories from database
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setIsLoading(true);
        const response = await fetch('/api/menu-category');
        if (response.ok) {
          const data = await response.json();
          // Map database data to CategoryData format
          const mappedData: CategoryData[] = data.map((item: any, index: number) => ({
            id: item.id,
            name: item.name,
            classification: "", // Remove classification field
            image: "",
            product_count: 0,
            created_at: item.created_at,
            updated_at: item.updated_at
          }));
          setCategories(mappedData);
        }
      } catch (error) {
        console.error('Error fetching categories:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewCategory(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ""
      }));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setNewCategory(prev => ({
          ...prev,
          image: e.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: {[key: string]: string} = {};

    if (!newCategory.name.trim()) {
      newErrors.name = "Nama kategori harus diisi";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveCategory = async () => {
    if (validateForm()) {
      try {
        let response;
        const method = editingCategory ? 'PUT' : 'POST';
        const body = editingCategory 
          ? { id: editingCategory.id, name: newCategory.name }
          : { name: newCategory.name };

        response = await fetch('/api/menu-category', {
          method: method,
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body)
        });

        if (response.ok) {
          const savedCategory = await response.json();
          const category: CategoryData = {
            id: savedCategory.id,
            name: savedCategory.name,
            classification: "", // Not stored in DB
            image: "", // Not stored in DB
            product_count: 0,
            created_at: savedCategory.created_at,
            updated_at: savedCategory.updated_at
          };

          if (editingCategory) {
            setCategories(prev => prev.map(cat => cat.id === category.id ? category : cat));
          } else {
            setCategories(prev => [...prev, category]);
          }

          handleModalClose();
          console.log(editingCategory ? "Kategori diperbarui:" : "Kategori baru ditambahkan:", category);
        } else {
          const errorData = await response.json();
          console.error('Failed to save category:', errorData.error);
          setErrors({ name: errorData.error || 'Gagal menyimpan kategori' });
        }
      } catch (error) {
        console.error('Error saving category:', error);
        setErrors({ name: 'Terjadi kesalahan saat menyimpan' });
      }
    }
  };

  const handleEditCategory = (category: CategoryData) => {
    setEditingCategory({ id: category.id, name: category.name });
    setNewCategory({ name: category.name, classification: category.classification, image: category.image });
    setIsModalOpen(true);
    setErrors({});
  };

  const handleDeleteCategory = async (id: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus kategori ini?")) {
      try {
        const response = await fetch('/api/menu-category', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id })
        });

        if (response.ok) {
          setCategories(prev => prev.filter(cat => cat.id !== id));
          console.log("Kategori dihapus");
        } else {
          const errorData = await response.json();
          console.error('Failed to delete category:', errorData.error);
          alert(errorData.error || 'Gagal menghapus kategori');
        }
      } catch (error) {
        console.error('Error deleting category:', error);
        alert('Terjadi kesalahan saat menghapus kategori');
      }
    }
  };

  const filteredCategories = categories.filter(category =>
    category.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleModalOpen = () => {
    setEditingCategory(null);
    setNewCategory({ name: "", classification: "", image: "" });
    setErrors({});
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    setNewCategory({ name: "", classification: "", image: "" });
    setErrors({});
  };

  return (
    <div>
      <TabNavigation activeTab={activeTab} onTabChange={onTabChange} />
      
      <div className="space-y-6">
        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Card - Info Panel */}
          <div className="bg-white rounded-lg border border-[#e6eef7]">
            <div className="p-6 border-b border-[#e6eef7]">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#1d2430]">Info Kategori</h2>
                <button
                  onClick={handleModalOpen}
                  className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors"
                >
                  <span>+</span>
                  <span>Tambah Kategori</span>
                </button>
              </div>
            </div>
            <div className="p-6">
              <p className="text-sm text-[#7a8190]">
                Kelola kategori produk Anda dari database. Klik tombol "Tambah Kategori" untuk menambahkan kategori baru.
              </p>
            </div>
          </div>

          {/* Right Card - Category List */}
          <div className="bg-white rounded-lg border border-[#e6eef7]">
            <div className="p-6 border-b border-[#e6eef7]">
              <h2 className="text-lg font-semibold text-[#1d2430]">Daftar Grup</h2>
            </div>

            <div className="p-6">
              {/* Search */}
              <div className="mb-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Cari Kategori"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                  />
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#7a8190]">🔍</span>
                </div>
              </div>

              {/* Category List */}
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1283e3] mx-auto mb-2"></div>
                  <p className="text-[#7a8190]">Memuat kategori...</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {filteredCategories.map((category) => (
                      <div
                        key={category.id}
                        className="flex items-center justify-between p-3 hover:bg-[#f8fafc] rounded-lg cursor-pointer group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#f1f5f9] flex items-center justify-center">
                            <span className="text-sm">+</span>
                          </div>
                          <div>
                            <div className="font-medium text-[#1d2430]">{category.name}</div>
                            <div className="text-xs text-[#7a8190]">
                              Dibuat: {new Date(category.created_at).toLocaleDateString('id-ID')}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditCategory(category)}
                            className="px-3 py-1 text-sm text-[#1283e3] hover:bg-[#e9f6ff] rounded-lg transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(category.id)}
                            className="px-3 py-1 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {filteredCategories.length === 0 && (
                    <div className="text-center py-8 text-[#7a8190]">
                      Tidak ada kategori yang ditemukan
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal for Add/Edit Category */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={handleModalClose}>
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#1d2430] mb-4">
                {editingCategory ? "Edit Kategori" : "Tambah Kategori"}
              </h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-2">
                    Nama Kategori *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={newCategory.name}
                    onChange={handleInputChange}
                    placeholder="Masukkan nama kategori"
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] ${
                      errors.name ? 'border-red-500' : 'border-[#e6eef7]'
                    }`}
                  />
                  <p className="text-xs text-[#7a8190] mt-1">
                    Nama kategori akan disimpan ke database
                  </p>
                  {errors.name && (
                    <p className="text-red-500 text-sm mt-1">{errors.name}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={handleModalClose}
                  className="px-4 py-2 border border-[#e6eef7] rounded-lg text-[#1d2430] hover:bg-[#f2f7ff] transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleSaveCategory}
                  className="px-4 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
                >
                  {editingCategory ? "Simpan Perubahan" : "Tambah"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}