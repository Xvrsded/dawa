"use client";

import { useState, useEffect, useRef } from "react";

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: ProductData) => void | Promise<void>;
  initialData?: ProductData;
}

interface ProductData {
  id?: string;
  name: string;
  description: string;
  base_cost: number;
  image: string;
  menu_category_id: string;
  unit_id: string;
  hpp: number;
  selling_price: number;
  imageFile?: File | null;
}

interface ProductErrors {
  name?: string;
  description?: string;
  base_cost?: string;
  hpp?: string;
  selling_price?: string;
  image?: string;
  menu_category_id?: string;
  unit_id?: string;
  imageFile?: string;
}

interface MenuCategory {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

interface Unit {
  id: string;
  code: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export default function AddProductModal({ isOpen, onClose, onSave, initialData }: AddProductModalProps) {
  const [formData, setFormData] = useState<ProductData>({
    name: "",
    description: "",
    base_cost: 0,
    image: "",
    menu_category_id: "",
    unit_id: "",
    hpp: 0,
    selling_price: 0,
    imageFile: null,
  });

  const [imagePreview, setImagePreview] = useState<string>("");

  const [errors, setErrors] = useState<ProductErrors>({});
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [isLoadingUnits, setIsLoadingUnits] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Check if form has changes from initial data
  const hasFormChanges = () => {
    if (!initialData) return true; // Always enable for new product
    
    return (
      formData.name !== initialData.name ||
      formData.description !== initialData.description ||
      formData.base_cost !== initialData.base_cost ||
      formData.image !== initialData.image ||
      formData.menu_category_id !== initialData.menu_category_id ||
      formData.unit_id !== initialData.unit_id ||
      formData.hpp !== initialData.hpp ||
      formData.selling_price !== initialData.selling_price ||
      formData.imageFile !== null // Any new file counts as change
    );
  };

  // Set initial data when editing
  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        imageFile: null,
      });
      setImagePreview(initialData.image || "");
    } else {
      setFormData({
        name: "",
        description: "",
        base_cost: 0,
        image: "",
        menu_category_id: "",
        unit_id: "",
        hpp: 0,
        selling_price: 0,
        imageFile: null,
      });
      setImagePreview("");
    }
  }, [initialData]);

  // Fetch categories from menu_category API
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setIsLoadingCategories(true);
        // console.log('Fetching categories from /api/menu-category...');
        const response = await fetch('/api/menu-category');
        
        if (response.ok) {
          const data = await response.json();
          // console.log('Fetched categories:', data);
          setCategories(data);
          
          // Set default category if available
          // Saat tambah produk baru (bukan edit), set kategori default
          if (!initialData && data.length > 0 && !formData.menu_category_id) {
            setFormData(prev => ({
              ...prev,
              menu_category_id: data[0].id
            }));
          }
        } else {
          console.error('Failed to fetch categories:', response.status);
        }
      } catch (error) {
        console.error('Error fetching categories:', error);
      } finally {
        setIsLoadingCategories(false);
      }
    };

    if (isOpen) {
      fetchCategories();
    }
  }, [isOpen]);

  // Fetch units from unit API
  useEffect(() => {
    const fetchUnits = async () => {
      try {
        setIsLoadingUnits(true);
        // console.log('Fetching units from /api/unit...');
        const response = await fetch('/api/unit');
        
        if (response.ok) {
          const data = await response.json();
          // console.log('Fetched units:', data);
          setUnits(data);
          
          // Set default unit if available
          // Saat tambah produk baru (bukan edit), set satuan default
          if (!initialData && data.length > 0 && !formData.unit_id) {
            setFormData(prev => ({
              ...prev,
              unit_id: data[0].id
            }));
          }
        } else {
          console.error('Failed to fetch units:', response.status);
        }
      } catch (error) {
        console.error('Error fetching units:', error);
      } finally {
        setIsLoadingUnits(false);
      }
    };

    if (isOpen) {
      fetchUnits();
    }
  }, [isOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['base_cost','hpp','selling_price'].includes(name)
        ? (value === '' ? 0 : parseFloat(value) || 0)
        : value
    }));
    
    // Clear error when user starts typing (only for form fields, not id)
    if (errors[name as keyof Omit<ProductErrors, 'id'>]) {
      setErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  const handleIncrement = (fieldName: 'hpp' | 'selling_price') => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: prev[fieldName] + 1
    }));
    
    // Clear error when incrementing
    if (errors[fieldName]) {
      setErrors(prev => ({
        ...prev,
        [fieldName]: undefined
      }));
    }
  };

  const handleDecrement = (fieldName: 'hpp' | 'selling_price') => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: Math.max(0, prev[fieldName] - 1)
    }));
    
    // Clear error when decrementing
    if (errors[fieldName]) {
      setErrors(prev => ({
        ...prev,
        [fieldName]: undefined
      }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: ProductErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Nama produk harus diisi";
    }

    if (formData.base_cost < 0) newErrors.base_cost = "Harga tidak boleh negatif";
    if (formData.hpp < 0) newErrors.hpp = "HPP tidak boleh negatif";
    if (formData.selling_price < 0) newErrors.selling_price = "Harga jual tidak boleh negatif";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSubmitting) return; // Prevent spam clicks
    
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    setSubmitStatus('idle');
    setSubmitMessage('');
    
    try {
      // Check if unit_id or menu_category_id changed in edit mode
      const isUnitChanged = initialData && formData.unit_id !== initialData.unit_id;
      const isCategoryChanged = initialData && formData.menu_category_id !== initialData.menu_category_id;
      const needsSoftDeleteAndClone = isUnitChanged || isCategoryChanged;
      
      if (needsSoftDeleteAndClone && initialData) {
        console.log('Unit or Category changed, performing soft delete and clone...');
        console.log('Initial data structure:', initialData);
        
        // Step 1: Soft delete old menu (set archived = true)
        console.log('Soft deleting menu with ID:', initialData.id);
        const softDeleteResponse = await fetch('/api/menu', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            id: initialData.id, 
            archived: true 
          })
        });

        console.log('Soft delete response status:', softDeleteResponse.status);
        if (!softDeleteResponse.ok) {
          const errorData = await softDeleteResponse.json().catch(() => ({}));
          console.error('Soft delete error response:', errorData);
          throw new Error('Gagal mengupdate produk lama. Silakan coba lagi.');
        }

        console.log('Old menu soft deleted successfully');

        // Step 2: Find and soft delete related recipes
        const recipesResponse = await fetch(`/api/recipe?menu_id=${initialData.id}&source=product_list`);
        if (recipesResponse.ok) {
          const recipes = await recipesResponse.json();
          console.log('Found recipes to soft delete:', recipes.length);
          
          for (const recipe of recipes) {
            // Step 3: Soft delete related recipe_items
            const recipeItemsResponse = await fetch(`/api/recipe-items?recipe_id=${recipe.id}&source=product_list&include_archived=false`);
            
            if (recipeItemsResponse.ok) {
              const recipeItems = await recipeItemsResponse.json();
              
              for (const recipeItem of recipeItems) {
                const itemDeleteResponse = await fetch('/api/recipe-items', {
                  method: 'PUT',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ id: recipeItem.id, archived: true })
                });

                if (!itemDeleteResponse.ok) {
                  console.error('Failed to soft delete recipe item:', recipeItem.id);
                  continue;
                }
              }
            }

            // Step 4: Soft delete the recipe
            console.log('Soft deleting recipe:', recipe.id);
            const recipeDeleteResponse = await fetch('/api/recipe', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ id: recipe.id, archived: true })
            });

            console.log('Recipe delete response status:', recipeDeleteResponse.status);
            if (!recipeDeleteResponse.ok) {
              const errorData = await recipeDeleteResponse.json().catch(() => ({}));
              console.error('Failed to soft delete recipe:', recipe.id, 'Error:', errorData);
              continue;
            } else {
              console.log('Recipe soft deleted successfully:', recipe.id);
            }
          }
        }

        // Step 5: Clone recipes with new menu_id (will be created after new menu is saved)
        // This will be handled after the new menu is created
      }

      // Save the form data (this will create new menu if needed)
      console.log('Saving new menu with data:', formData);
      await onSave(formData);
      console.log('New menu saved successfully');
      
      // If we performed soft delete and clone, we need to clone the recipes
      if (needsSoftDeleteAndClone && initialData) {
        console.log('Cloning recipes to new menu...');
        
        // Wait a bit to ensure the new menu is created and available
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Fetch the newly created menu to get its ID
        console.log('Fetching new menu to find the created one...');
        const newMenuResponse = await fetch('/api/menu');
        if (newMenuResponse.ok) {
          const allMenus = await newMenuResponse.json();
          console.log('All menus fetched:', allMenus.length);
          
          const newMenu = allMenus.find((menu: any) => 
            menu.name === formData.name && 
            menu.menu_category_id === formData.menu_category_id &&
            menu.unit_id === formData.unit_id &&
            !menu.archived
          );
          
          console.log('Looking for menu with criteria:', {
            name: formData.name,
            menu_category_id: formData.menu_category_id,
            unit_id: formData.unit_id
          });
          
          if (newMenu) {
            console.log('Found new menu:', newMenu.id);
            
            // Clone recipes from old menu to new menu
            console.log('Fetching old recipes from menu:', initialData.id);
            const oldRecipesResponse = await fetch(`/api/recipe?menu_id=${initialData.id}&include_archived=true&source=product_list`);
            if (oldRecipesResponse.ok) {
              const oldRecipes = await oldRecipesResponse.json();
              console.log('Found old recipes to clone:', oldRecipes.length);
              
              for (const oldRecipe of oldRecipes) {
                console.log('Cloning recipe:', oldRecipe.id, 'to new menu:', newMenu.id);
                // Create new recipe with new menu_id
                const newRecipeResponse = await fetch('/api/recipe', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    menu_id: newMenu.id,
                    name: oldRecipe.name,
                    total_cost: oldRecipe.total_cost,
                    selling_price: oldRecipe.selling_price,
                    head_cost: oldRecipe.head_cost,
                    modal_plus_head: oldRecipe.modal_plus_head,
                    hpp_percent: oldRecipe.hpp_percent
                  })
                });

                if (newRecipeResponse.ok) {
                  const newRecipe = await newRecipeResponse.json();
                  console.log('New recipe created:', newRecipe.id);

                  // Clone recipe items
                  console.log('Fetching recipe items for old recipe:', oldRecipe.id);
                  const oldRecipeItemsResponse = await fetch(`/api/recipe-items?recipe_id=${oldRecipe.id}&include_archived=true`);
                  if (oldRecipeItemsResponse.ok) {
                    const oldRecipeItems = await oldRecipeItemsResponse.json();
                    console.log('Found old recipe items to clone:', oldRecipeItems.length);
                    
                    // First, create all default items and build mapping
                    const defaultItems = oldRecipeItems.filter((item: any) => !item.is_optional);
                    const itemIdMapping: { [key: string]: string } = {};

                    // Create default items first
                    for (const item of defaultItems) {
                      console.log('Creating default item:', item.item_name);
                      const newItemResponse = await fetch('/api/recipe-items', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_basic_id: item.unit_basic_id,
                          item_type: item.item_type,
                          is_optional: false,
                          parent_item_id: null,
                          qty_basic: item.qty_basic,
                          cost_basic_per_qty: item.cost_basic_per_qty,
                          unit_convert: item.unit_convert,
                          qty_convert: item.qty_convert,
                          cost_per_qty_convert: item.cost_per_qty_convert,
                          note: item.note
                        })
                      });

                      if (newItemResponse.ok) {
                        const newItem = await newItemResponse.json();
                        itemIdMapping[item.id] = newItem.id;
                        console.log('Default item created:', newItem.id);
                      } else {
                        console.error('Failed to create default item:', item.item_name);
                      }
                    }

                    // Then, create optional items with mapped parent IDs
                    const optionalItems = oldRecipeItems.filter((item: any) => item.is_optional);
                    for (const item of optionalItems) {
                      const originalParentId = item.parent_item_id;
                      const newParentId = itemIdMapping[originalParentId || ''] || null;
                      console.log('Creating optional item:', item.item_name, 'with parent:', newParentId);

                      const optionalItemResponse = await fetch('/api/recipe-items', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_basic_id: item.unit_basic_id,
                          item_type: item.item_type,
                          is_optional: true,
                          parent_item_id: newParentId,
                          qty_basic: item.qty_basic,
                          cost_basic_per_qty: item.cost_basic_per_qty,
                          unit_convert: item.unit_convert,
                          qty_convert: item.qty_convert,
                          cost_per_qty_convert: item.cost_per_qty_convert,
                          note: item.note
                        })
                      });

                      if (optionalItemResponse.ok) {
                        console.log('Optional item created:', item.item_name);
                      } else {
                        console.error('Failed to create optional item:', item.item_name);
                      }
                    }
                  } else {
                    console.error('Failed to fetch old recipe items');
                  }
                } else {
                  const errorData = await newRecipeResponse.json().catch(() => ({}));
                  console.error('Failed to create new recipe:', errorData);
                }
              }
              
              console.log('Recipe cloning completed');
            } else {
              console.error('Failed to fetch old recipes for cloning');
            }
          } else {
            console.error('New menu not found after creation');
          }
        } else {
          console.error('Failed to fetch menus for finding new menu');
        }
      }
      
      // Success
      setSubmitStatus('success');
      setSubmitMessage(needsSoftDeleteAndClone && initialData 
        ? 'Produk berhasil diperbarui! Data recipe telah dipindahkan ke produk baru.' 
        : (initialData ? 'Produk berhasil diperbarui!' : 'Produk berhasil ditambahkan!'));
      
      // Reset form after successful submission
      setFormData({
        name: "",
        description: "",
        base_cost: 0,
        image: "",
        menu_category_id: categories.length > 0 ? categories[0].id : "",
        unit_id: units.length > 0 ? units[0].id : "",
        hpp: 0,
        selling_price: 0,
        imageFile: null,
      });
      setImagePreview("");
      
      // Close modal after showing success message
      setTimeout(() => {
        onClose();
        setSubmitStatus('idle');
        setSubmitMessage('');
      }, 1500);
      
    } catch (error: any) {
      // Error
      setSubmitStatus('error');
      setSubmitMessage(error?.message || 'Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#e6eef7]">
          <h2 className="text-xl font-semibold text-[#1d2430]">
            {initialData ? "Edit Produk" : "Tambah Produk"}
          </h2>
          <button
            onClick={onClose}
            className="text-[#7a8190] hover:text-[#1d2430] transition-colors"
            disabled={isSubmitting}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Loading Overlay */}
        {isSubmitting && (
          <div className="absolute inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 rounded-lg">
            <div className="bg-white rounded-lg p-6 flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1283e3]"></div>
              <p className="text-sm text-[#1d2430] font-medium">
                {initialData ? 'Memperbarui produk...' : 'Menyimpan produk...'}
              </p>
            </div>
          </div>
        )}

        {/* Success/Error Overlay */}
        {submitStatus !== 'idle' && !isSubmitting && (
          <div 
            className="absolute inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 rounded-lg cursor-pointer"
            onClick={() => {
              setSubmitStatus('idle');
              setSubmitMessage('');
              if (submitStatus === 'success') {
                onClose();
              }
            }}
          >
            <div 
              className={`bg-white rounded-lg p-6 flex flex-col items-center gap-4 ${
                submitStatus === 'success' ? 'border-2 border-[#10b981]' : 'border-2 border-[#ef4444]'
              }`}
              onClick={(e) => e.stopPropagation()} // Prevent closing when clicking the content
            >
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                submitStatus === 'success' ? 'bg-[#10b981] text-white' : 'bg-[#ef4444] text-white'
              }`}>
                {submitStatus === 'success' ? (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
              <p className={`text-sm font-medium ${
                submitStatus === 'success' ? 'text-[#10b981]' : 'text-[#ef4444]'
              }`}>
                {submitMessage}
              </p>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Nama Produk */}
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Nama Produk *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent ${
                errors.name ? 'border-red-500' : 'border-[#e6eef7]'
              }`}
              placeholder="Masukkan nama produk"
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
          </div>

          {/* Deskripsi */}
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Deskripsi
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              rows={3}
              className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
              placeholder="Masukkan deskripsi produk"
            />
          </div>

          {/* Harga */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1d2430] mb-2">
                Modal
              </label>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => handleDecrement('hpp')}
                  className="px-3 py-[12px] bg-[#f8fafc] border border-[#e6eef7] rounded-l-lg hover:bg-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-colors"
                  aria-label="Kurangi HPP"
                >
                  <svg className="w-4 h-4 text-[#64748b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <input
                  type="number"
                  name="hpp"
                  value={formData.hpp === 0 ? '' : formData.hpp}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                  className={`flex-1 px-3 py-2 border-t border-b border-[#e6eef7] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-center ${
                    errors.hpp ? 'border-red-500' : 'border-[#e6eef7]'
                  }`}
                  placeholder="Rp. 0"
                />
                <button
                  type="button"
                  onClick={() => handleIncrement('hpp')}
                  className="px-3 py-[12px] bg-[#f8fafc] border border-[#e6eef7] rounded-r-lg hover:bg-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-colors"
                  aria-label="Tambah HPP"
                >
                  <svg className="w-4 h-4 text-[#64748b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
              {errors.hpp && (
                <p className="text-red-500 text-sm mt-1">{errors.hpp}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1d2430] mb-2">
                Harga Jual
              </label>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => handleDecrement('selling_price')}
                  className="px-3 py-[12px] bg-[#f8fafc] border border-[#e6eef7] rounded-l-lg hover:bg-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-colors"
                  aria-label="Kurangi Harga Jual"
                >
                  <svg className="w-4 h-4 text-[#64748b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <input
                  type="number"
                  name="selling_price"
                  value={formData.selling_price === 0 ? '' : formData.selling_price}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                  className={`flex-1 px-3 py-2 border-t border-b border-[#e6eef7] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-center ${
                    errors.selling_price ? 'border-red-500' : 'border-[#e6eef7]'
                  }`}
                  placeholder="Rp. 0"
                />
                <button
                  type="button"
                  onClick={() => handleIncrement('selling_price')}
                  className="px-3 py-[12px] bg-[#f8fafc] border border-[#e6eef7] rounded-r-lg hover:bg-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-colors"
                  aria-label="Tambah Harga Jual"
                >
                  <svg className="w-4 h-4 text-[#64748b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
              {errors.selling_price && (
                <p className="text-red-500 text-sm mt-1">{errors.selling_price}</p>
              )}
            </div>
          </div>

          {/* Kategori dan Unit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1d2430] mb-2">
                Kategori Produk
              </label>
              <select
                name="menu_category_id"
                value={formData.menu_category_id}
                onChange={handleInputChange}
                disabled={isLoadingCategories}
                className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                {isLoadingCategories ? (
                  <option value="">Memuat kategori...</option>
                ) : categories.length === 0 ? (
                  <option value="">Tidak ada kategori tersedia</option>
                ) : (
                  categories.map(category => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1d2430] mb-2">
                Satuan
              </label>
              <select
                name="unit_id"
                value={formData.unit_id}
                onChange={handleInputChange}
                disabled={isLoadingUnits}
                className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                {isLoadingUnits ? (
                  <option value="">Memuat satuan...</option>
                ) : units.length === 0 ? (
                  <option value="">Tidak ada satuan tersedia</option>
                ) : (
                  units.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Upload / Manage Gambar */}
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Gambar Produk
            </label>
            <div className="border-2 border-dashed border-[#e6eef7] rounded-lg p-6 text-center flex flex-col items-center justify-center gap-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                id="image-upload"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      setFormData(prev => ({
                        ...prev,
                        imageFile: file,
                      }));
                      setImagePreview(event.target?.result as string || "");
                    };
                    reader.readAsDataURL(file);
                  }
                }}
              />

              {(imagePreview || formData.image) ? (
                <>
                  <div className="w-40 h-40 max-w-full rounded-xl overflow-hidden shadow-sm border border-[#e6eef7] bg-white">
                    <img
                      src={imagePreview || formData.image}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-3 mt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 border border-[#d1d5db] rounded-lg text-sm text-[#1f2933] bg-white hover:bg-[#f5f7fb] transition-colors"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData(prev => ({ ...prev, image: "", imageFile: null }));
                        setImagePreview("");
                      }}
                      className="px-4 py-2 border border-[#e11d48] text-[#e11d48] rounded-lg text-sm bg-white hover:bg-[#fef2f2] transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[#7a8190] mb-1 text-2xl">
                    📷
                  </div>
                  <p className="text-sm text-[#7a8190] mb-2">
                    klik untuk upload
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-block bg-[#1283e3] text-white px-4 py-2 rounded-lg cursor-pointer hover:bg-[#0f6bb8] transition-colors"
                  >
                    Pilih Gambar
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#e6eef7]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f5f7fb] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (initialData && !hasFormChanges())}
              className={`px-4 py-2 rounded-lg transition-colors ${
                isSubmitting || (initialData && !hasFormChanges())
                  ? 'bg-gray-400 text-gray-200 cursor-not-allowed' 
                  : 'bg-[#1283e3] text-white hover:bg-[#0f6bb8]'
              }`}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  {initialData ? 'Memperbarui...' : 'Menyimpan...'}
                </span>
              ) : (
                initialData ? 'Update Produk' : 'Simpan Produk'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
