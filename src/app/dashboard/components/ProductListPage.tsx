"use client";

import { useState, useEffect } from "react";
import TabNavigation from "./TabNavigation";
import AddProductModal from "./AddProductModal";

interface ProductListPageProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

interface ProductData {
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

interface Item {
  id: string;
  unit_id: string | null;
  category_id: string | null;
  product_name: string;
  description: string | null;
  image: string | null;
  created_at: string;
  updated_at: string;
  category_name?: string | null;
  unit_name?: string | null;
  selling_price?: number | null;
  total_cost?: number | null;
  modal_plus_head?: number | null;
  recipe_id?: string | null;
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

export default function ProductListPage({ activeTab, onTabChange }: ProductListPageProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [products, setProducts] = useState<Item[]>([]);
  const [editingProduct, setEditingProduct] = useState<Item | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkDelete, setShowBulkDelete] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteStatus, setDeleteStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [deleteMessage, setDeleteMessage] = useState<string>('');

  // Fetch menus (products) from database
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setIsLoading(true);
        console.log('Fetching products from /api/products...');
        const response = await fetch('/api/products');
        console.log('Response status:', response.status);
        
        if (response.ok) {
          const data = await response.json();
          const rows = Array.isArray(data) ? data : (data?.data || []);
          console.log('Fetched products from database:', rows);
          setProducts(rows);
        } else {
          const errorData = await response.json().catch(() => ({}));
          console.error('Failed to fetch products:', response.status, errorData);
          
          // Show user-friendly error
          if (response.status === 500) {
            console.error('Database connection error. Please check your .env.local file and database connection.');
          }
        }
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, []);

  // Fetch categories for filter dropdown
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('/api/menu-category');
        if (res.ok) {
          const data = await res.json();
          setCategories(data);
        }
      } catch (e) {
        console.error('Error fetching categories for filter', e);
      }
    };
    fetchCategories();
  }, []);

  // Fetch units for displaying unit_name correctly
  useEffect(() => {
    const fetchUnits = async () => {
      try {
        const res = await fetch('/api/unit');
        if (res.ok) {
          const data = await res.json();
          setUnits(data);
        }
      } catch (e) {
        console.error('Error fetching units for product list', e);
      }
    };
    fetchUnits();
  }, []);

  // Compute filtered products based on category and search query
  const filteredProducts = (
    selectedCategoryId
      ? products.filter((p) => (p.category_id || "") === selectedCategoryId)
      : products
  ).filter((p: Item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (p.product_name || "").toLowerCase().includes(q) ||
      (p.description || "").toLowerCase().includes(q) ||
      (p.unit_name || "").toLowerCase().includes(q) ||
      (p.category_name || "").toLowerCase().includes(q)
    );
  });

  const allSelected = filteredProducts.length > 0 && filteredProducts.every(p => selectedIds.includes(p.id));

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredProducts.map(p => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds(prev => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter(x => x !== id);
    });
  };

  const handleAddProduct = async (productData: ProductData) => {
    try {
      // console.log('Sending product data (multipart):', productData);

      const formData = new FormData();
      formData.append('name', productData.name);
      formData.append('description', productData.description ?? '');
      formData.append('menu_category_id', productData.menu_category_id);
      if (productData.unit_id) formData.append('unit_id', productData.unit_id);
      // Untuk create, biasanya tidak ada path image; server akan pakai image_file saja
      if (productData.imageFile) formData.append('image_file', productData.imageFile);

      const response = await fetch('/api/item', {
        method: 'POST',
        body: formData,
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

      if (response.ok) {
        const newProduct = await response.json();
        console.log("Product added successfully:", newProduct);

        // Create or update recipe for HPP and selling price
        try {
          const recipeRes = await fetch('/api/recipe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              menu_id: newProduct.id,
              name: null,
              total_cost: null,
              head_cost: null,
              modal_plus_head: productData.hpp,
              selling_price: productData.selling_price,
              hpp_percent: null,
            }),
          });
          const recipe = recipeRes.ok ? await recipeRes.json() : null;
          const newCategoryId =
            (newProduct.menu_category_id ?? newProduct.category_id ?? productData.menu_category_id ?? null) as string | null;

          const newCategoryName =
            (newProduct.category_name as string | null) ??
            (categories.find(cat => cat.id === newCategoryId)?.name ?? null);

          const newUnitId =
            (newProduct.unit_id ?? productData.unit_id ?? null) as string | null;

          const newUnitName =
            (newProduct.unit_name as string | null) ??
            (units.find(u => u.id === newUnitId)?.name ?? null);

          setProducts(prev => [
            ...prev,
            {
              ...newProduct,
              product_name: newProduct.name ?? newProduct.product_name ?? productData.name,
              category_id: newCategoryId,
              unit_id: newUnitId,
              category_name: newCategoryName,
              unit_name: newUnitName,
              modal_plus_head: productData.hpp,
              selling_price: productData.selling_price,
              recipe_id: recipe?.id ?? null,
            } as Item,
          ]);
        } catch (e) {
          console.error('Failed to create recipe for new product', e);
          setProducts(prev => [...prev, newProduct]);
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Failed to add product. Status:', response.status, 'Error:', errorData);
      }
    } catch (error) {
      console.error('Error adding product:', error);
    }
  };

  const handleEditProduct = (product: Item) => {
    setEditingProduct(product);
    setIsEditModalOpen(true);
  };

  const handleUpdateProduct = async (productData: ProductData) => {
    if (!editingProduct) return;
    
    try {
      // Check if unit_id or menu_category_id changed
      const isUnitChanged = productData.unit_id !== editingProduct.unit_id;
      const isCategoryChanged = productData.menu_category_id !== editingProduct.category_id;
      const needsSoftDeleteAndClone = isUnitChanged || isCategoryChanged;
      
      // If unit or category changed, AddProductModal will handle soft delete & clone
      // So we need to create new product, don't update existing recipe
      if (needsSoftDeleteAndClone) {
        console.log('Unit or Category changed, AddProductModal will handle soft delete & clone');
        
        // Create new product (similar to handleAddProduct but without ID)
        const formData = new FormData();
        formData.append('name', productData.name);
        formData.append('description', productData.description ?? '');
        formData.append('menu_category_id', productData.menu_category_id);
        if (productData.unit_id) formData.append('unit_id', productData.unit_id);
        if (productData.imageFile) formData.append('image_file', productData.imageFile);
        if (productData.image) formData.append('image', productData.image);

        const response = await fetch('/api/item', {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          const newProduct = await response.json();
          console.log("New product created successfully:", newProduct);
          
          // Create recipe for new product
          try {
            const recipeRes = await fetch('/api/recipe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                menu_id: newProduct.id,
                name: null,
                total_cost: null,
                head_cost: null,
                modal_plus_head: productData.hpp,
                selling_price: productData.selling_price,
                hpp_percent: null,
              }),
            });
            const recipe = recipeRes.ok ? await recipeRes.json() : null;
            
            // Refresh products from database to ensure consistency
            const refreshResponse = await fetch('/api/item');
            if (refreshResponse.ok) {
              const refreshedData = await refreshResponse.json();
              setProducts(refreshedData);
            } else {
              // Fallback: remove old product first, then add new product
              setProducts(prev => {
                const filtered = prev.filter(p => p.id !== editingProduct.id);
                return [...filtered, {
                  ...newProduct,
                  product_name: newProduct.name,
                  category_id: newProduct.menu_category_id,
                  category_name: categories.find(cat => cat.id === newProduct.menu_category_id)?.name || null,
                  unit_id: newProduct.unit_id,
                  unit_name: units.find(u => u.id === newProduct.unit_id)?.name || null,
                  modal_plus_head: productData.hpp,
                  selling_price: productData.selling_price,
                  recipe_id: recipe?.id || null,
                } as Item];
              });
            }
          } catch (e) {
            console.error('Failed to create recipe for new product', e);
            // Refresh products from database to ensure consistency
            const refreshResponse = await fetch('/api/item');
            if (refreshResponse.ok) {
              const refreshedData = await refreshResponse.json();
              setProducts(refreshedData);
            } else {
              // Fallback: remove old product and add new product
              setProducts(prev => {
                const filtered = prev.filter(p => p.id !== editingProduct.id);
                return [...filtered, newProduct as Item];
              });
            }
          }
        } else {
          throw new Error('Failed to create new product');
        }
        
        return; // Don't need to remove old product again since it's already done above
      }
      
      // Normal update flow (no unit/category change)
      const formData = new FormData();
      formData.append('id', editingProduct.id);
      formData.append('name', productData.name);
      formData.append('description', productData.description ?? '');
      formData.append('menu_category_id', productData.menu_category_id);
      if (productData.unit_id) formData.append('unit_id', productData.unit_id);
      // Kirim path image yang ada (misalnya URL lama atau path lokal seperti /images/menu/..)
      if (productData.image) {
        formData.append('image', productData.image);
      }
      if (productData.imageFile) formData.append('image_file', productData.imageFile);

      const response = await fetch('/api/item', {
        method: 'PUT',
        body: formData,
      });

      if (response.ok) {
        const updatedProduct = await response.json();

        // Update or create recipe row (only if no soft delete needed)
        try {
          const method = editingProduct.recipe_id ? 'PUT' : 'POST';
          const recipePayload = editingProduct.recipe_id
            ? {
                id: editingProduct.recipe_id,
                menu_id: editingProduct.id,
                name: null,
                total_cost: null,
                selling_price: productData.selling_price,
                head_cost: null,
                modal_plus_head: productData.hpp,
                hpp_percent: null,
              }
            : {
                menu_id: editingProduct.id,
                name: null,
                total_cost: null,
                selling_price: productData.selling_price,
                head_cost: null,
                modal_plus_head: productData.hpp,
                hpp_percent: null,
              };
          const recipeRes = await fetch('/api/recipe', {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(recipePayload),
          });
          const recipe = recipeRes.ok ? await recipeRes.json() : null;

          setProducts(prev => prev.map(p => {
            if (p.id !== editingProduct.id) return p;

            const newCategoryId =
              (updatedProduct.menu_category_id ?? updatedProduct.category_id ?? productData.menu_category_id ?? p.category_id) as string | null;

            const newCategoryName =
              (updatedProduct.category_name as string | null) ??
              (categories.find(cat => cat.id === newCategoryId)?.name ?? p.category_name ?? null);

            const newUnitId =
              (updatedProduct.unit_id ?? productData.unit_id ?? p.unit_id ?? null) as string | null;

            const newUnitName =
              (updatedProduct.unit_name as string | null) ??
              (units.find(u => u.id === newUnitId)?.name ?? p.unit_name ?? null);

            return {
              ...p,
              ...updatedProduct,
              image: (updatedProduct.image ?? productData.image ?? p.image) as string | null,
              // Pastikan nama yang ditampilkan di tabel ikut terupdate
              product_name: (updatedProduct.name ?? updatedProduct.product_name ?? productData.name) as string,
              category_id: newCategoryId,
              category_name: newCategoryName,
              unit_id: newUnitId,
              unit_name: newUnitName,
              modal_plus_head: productData.hpp,
              selling_price: productData.selling_price,
              recipe_id: recipe?.id ?? p.recipe_id ?? null,
            } as Item;
          }));
        } catch (e) {
          console.error('Failed to upsert recipe', e);
          setProducts(prev => prev.map(p =>
            p.id === editingProduct.id
              ? {
                  ...p,
                  ...updatedProduct,
                  image: (updatedProduct.image ?? productData.image ?? p.image) as string | null,
                  modal_plus_head: productData.hpp,
                  selling_price: productData.selling_price,
                }
              : p
          ));
        }
        // console.log("Product updated successfully:", updatedProduct);
        setIsEditModalOpen(false);
        setEditingProduct(null);
      } else {
        console.error('Failed to update product');
      }
    } catch (error) {
      console.error('Error updating product:', error);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (isDeleting) return; // Prevent spam clicks
    
    setIsDeleting(true);
    setDeleteStatus('idle');
    setDeleteMessage('');
    
    try {
      console.log('Starting soft delete process for product:', id);
      
      // Step 1: Soft delete the menu (set archived = true)
      const menuResponse = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, archived: true })
      });

      if (!menuResponse.ok) {
        const errorData = await menuResponse.json().catch(() => ({}));
        console.error('Failed to soft delete menu:', errorData);
        throw new Error('Gagal menghapus produk. Silakan coba lagi.');
      }

      console.log('Menu soft deleted successfully');

      // Step 2: Find and soft delete related recipes
      const recipesResponse = await fetch(`/api/recipe?menu_id=${id}&source=product_list`);
      if (recipesResponse.ok) {
        const recipes = await recipesResponse.json();
        console.log('Found recipes to soft delete:', recipes.length);
        
        for (const recipe of recipes) {
          // Step 3: Find and soft delete related recipe_items BEFORE soft deleting recipe
          const recipeItemsResponse = await fetch(`/api/recipe-items?recipe_id=${recipe.id}&source=product_list&include_archived=false`);
          console.log('Fetching recipe items for recipe_id:', recipe.id, 'Response status:', recipeItemsResponse.status);
          
          if (recipeItemsResponse.ok) {
            const recipeItems = await recipeItemsResponse.json();
            console.log('Found recipe items to soft delete:', recipeItems.length, 'Items:', recipeItems);
            
            for (const recipeItem of recipeItems) {
              console.log('Attempting to soft delete recipe item:', recipeItem.id);
              const itemDeleteResponse = await fetch('/api/recipe-items', {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ id: recipeItem.id, archived: true })
              });

              console.log('Recipe item delete response status:', itemDeleteResponse.status);
              
              if (!itemDeleteResponse.ok) {
                const errorData = await itemDeleteResponse.json().catch(() => ({}));
                console.error('Failed to soft delete recipe item:', recipeItem.id, 'Error:', errorData);
                // Continue to next item even if one fails
                continue;
              } else {
                console.log('Recipe item soft deleted successfully:', recipeItem.id);
              }
            }
          } else {
            const errorData = await recipeItemsResponse.json().catch(() => ({}));
            console.error('Failed to fetch recipe items for recipe:', recipe.id, 'Error:', errorData);
          }

          // Step 4: Soft delete the recipe AFTER deleting its items
          const recipeDeleteResponse = await fetch('/api/recipe', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ id: recipe.id, archived: true })
          });

          if (!recipeDeleteResponse.ok) {
            console.error('Failed to soft delete recipe:', recipe.id);
            // Continue to next recipe even if one fails
            continue;
          } else {
            console.log('Recipe soft deleted successfully:', recipe.id);
          }
        }
      } else {
        console.log('No recipes found or recipes already archived for menu_id:', id);
      }

      // Step 4: Create new recipe with same data but menu_id = null
      // We need to fetch the recipes we just soft deleted for cloning
      const recipesResponseClone = await fetch(`/api/recipe?menu_id=${id}&include_archived=true&source=product_list`);
      if (recipesResponseClone.ok) {
        const recipesToClone = await recipesResponseClone.json();
        console.log('Creating new recipes without menu reference:', recipesToClone.length);
        
        for (const recipe of recipesToClone) {
          // Clone recipe with EXACT same data, just set menu_id to null
          const newRecipeResponse = await fetch('/api/recipe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              menu_id: null, // Set to null as requested
              name: recipe.name,
              total_cost: recipe.total_cost,
              selling_price: recipe.selling_price,
              head_cost: recipe.head_cost,
              modal_plus_head: recipe.modal_plus_head,
              hpp_percent: recipe.hpp_percent
            })
          });

          if (newRecipeResponse.ok) {
            const newRecipe = await newRecipeResponse.json();
            console.log('New recipe created successfully:', newRecipe.id);

            // Step 5: Create new recipe_items with EXACT same data but new recipe_id
            const recipeItemsResponseClone = await fetch(`/api/recipe-items?recipe_id=${recipe.id}&include_archived=true`);
            if (recipeItemsResponseClone.ok) {
              const recipeItemsToClone = await recipeItemsResponseClone.json();
              console.log('Creating new recipe items:', recipeItemsToClone.length);
              
              // First, create all default items and build mapping
              const defaultItems = recipeItemsToClone.filter((item: any) => !item.is_optional);
              const itemIdMapping: { [key: string]: string } = {};

              // Create default items first
              for (const item of defaultItems) {
                const newItemResponse = await fetch('/api/recipe-items', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    recipe_id: newRecipe.id, // Use the new recipe ID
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
                  console.log('New default recipe item created successfully:', item.item_name);
                }
              }

              // Then, create optional items with mapped parent IDs
              const optionalItems = recipeItemsToClone.filter((item: any) => item.is_optional);
              for (const item of optionalItems) {
                const originalParentId = item.parent_item_id;
                const newParentId = itemIdMapping[originalParentId || ''] || null;

                const newItemResponse = await fetch('/api/recipe-items', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    recipe_id: newRecipe.id, // Use new recipe ID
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

                if (newItemResponse.ok) {
                  console.log('New optional recipe item created successfully:', item.item_name);
                } else {
                  const errorData = await newItemResponse.json().catch(() => ({}));
                  console.error('Failed to create new recipe item:', errorData);
                }
              }
            } else {
              console.error('Failed to fetch recipe items for cloning');
            }
          } else {
            const errorData = await newRecipeResponse.json().catch(() => ({}));
            console.error('Failed to create new recipe:', errorData);
          }
        }
      } else {
        console.log('No recipes found for cloning');
      }

      // Update local state
      setProducts(prev => prev.filter(p => p.id !== id));
      console.log("Product and related data soft deleted successfully");
      setDeleteConfirmId(null);
      
      // Success
      setDeleteStatus('success');
      setDeleteMessage('Produk berhasil dihapus. Data recipe telah dipindahkan ke recipe tanpa produk.');
      
      // Hide success message after 3 seconds
      setTimeout(() => {
        setDeleteStatus('idle');
        setDeleteMessage('');
      }, 3000);
      
    } catch (error: any) {
      console.error('Error soft deleting product:', error);
      setDeleteStatus('error');
      setDeleteMessage(error?.message || 'Terjadi kesalahan saat menghapus produk. Silakan coba lagi.');
      
      // Hide error message after 5 seconds
      setTimeout(() => {
        setDeleteStatus('idle');
        setDeleteMessage('');
      }, 5000);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (isDeleting) return; // Prevent spam clicks
    
    setIsDeleting(true);
    setDeleteStatus('idle');
    setDeleteMessage('');
    
    try {
      console.log('Starting bulk delete process for products:', selectedIds);
      
      // Delete all selected products using the same logic as single delete
      for (const id of selectedIds) {
        console.log('Processing product:', id);
        
        // Step 1: Soft delete the menu (set archived = true)
        const menuResponse = await fetch('/api/products', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id, archived: true })
        });

        if (!menuResponse.ok) {
          const errorData = await menuResponse.json().catch(() => ({}));
          console.error('Failed to soft delete menu:', id, errorData);
          throw new Error(`Gagal menghapus produk. Silakan coba lagi.`);
        }

        console.log('Menu soft deleted successfully:', id);

        // Step 2: Find and soft delete related recipes
        const recipesResponse = await fetch(`/api/recipe?menu_id=${id}&source=product_list`);
        if (recipesResponse.ok) {
          const recipes = await recipesResponse.json();
          console.log('Found recipes to soft delete for product', id, ':', recipes.length);
          
          for (const recipe of recipes) {
            // Step 3: Find and soft delete related recipe_items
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
            const recipeDeleteResponse = await fetch('/api/recipe', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ id: recipe.id, archived: true })
            });

            if (!recipeDeleteResponse.ok) {
              console.error('Failed to soft delete recipe:', recipe.id);
              continue;
            }
          }
        }

        // Step 5: Clone recipes with menu_id = null (same logic as single delete)
        const recipesResponseClone = await fetch(`/api/recipe?menu_id=${id}&include_archived=true&source=product_list`);
        if (recipesResponseClone.ok) {
          const recipesToClone = await recipesResponseClone.json();
          
          for (const recipe of recipesToClone) {
            const newRecipeResponse = await fetch('/api/recipe', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                menu_id: null,
                name: recipe.name,
                total_cost: recipe.total_cost,
                selling_price: recipe.selling_price,
                head_cost: recipe.head_cost,
                modal_plus_head: recipe.modal_plus_head,
                hpp_percent: recipe.hpp_percent
              })
            });

            if (newRecipeResponse.ok) {
              const newRecipe = await newRecipeResponse.json();

              const recipeItemsResponseClone = await fetch(`/api/recipe-items?recipe_id=${recipe.id}&include_archived=true`);
              if (recipeItemsResponseClone.ok) {
                const recipeItemsToClone = await recipeItemsResponseClone.json();
                
                // First, create all default items and build mapping
                const defaultItems = recipeItemsToClone.filter((item: any) => !item.is_optional);
                const itemIdMapping: { [key: string]: string } = {};

                // Create default items first
                for (const item of defaultItems) {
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
                  }
                }

                // Then, create optional items with mapped parent IDs
                const optionalItems = recipeItemsToClone.filter((item: any) => item.is_optional);
                for (const item of optionalItems) {
                  const originalParentId = item.parent_item_id;
                  const newParentId = itemIdMapping[originalParentId || ''] || null;

                  await fetch('/api/recipe-items', {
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
                }
              }
            }
          }
        }
      }

      // Update local state
      setProducts(prev => prev.filter(p => !selectedIds.includes(p.id)));
      setSelectedIds([]);
      setShowBulkDelete(false);
      
      console.log("Bulk delete completed successfully");
      
      // Success
      setDeleteStatus('success');
      setDeleteMessage(`${selectedIds.length} produk berhasil dihapus. Data recipe telah dipindahkan ke recipe tanpa produk.`);
      
      // Hide success message after 3 seconds
      setTimeout(() => {
        setDeleteStatus('idle');
        setDeleteMessage('');
      }, 3000);
      
    } catch (error: any) {
      console.error('Error bulk deleting products:', error);
      setDeleteStatus('error');
      setDeleteMessage(error?.message || 'Terjadi kesalahan saat menghapus produk. Silakan coba lagi.');
      
      // Hide error message after 5 seconds
      setTimeout(() => {
        setDeleteStatus('idle');
        setDeleteMessage('');
      }, 5000);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      {/* Loading Overlay */}
      {isDeleting && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1283e3]"></div>
            <p className="text-sm text-[#1d2430] font-medium">
              {selectedIds.length > 1 
                ? `Menghapus ${selectedIds.length} produk...` 
                : 'Menghapus produk...'
              }
            </p>
          </div>
        </div>
      )}

      {/* Success/Error Overlay */}
      {deleteStatus !== 'idle' && !isDeleting && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className={`bg-white rounded-lg p-6 flex flex-col items-center gap-4 ${
            deleteStatus === 'success' ? 'border-2 border-[#10b981]' : 'border-2 border-[#ef4444]'
          }`}>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              deleteStatus === 'success' ? 'bg-[#10b981] text-white' : 'bg-[#ef4444] text-white'
            }`}>
              {deleteStatus === 'success' ? (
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
              deleteStatus === 'success' ? 'text-[#10b981]' : 'text-[#ef4444]'
            }`}>
              {deleteMessage}
            </p>
          </div>
        </div>
      )}

      <TabNavigation activeTab={activeTab} onTabChange={onTabChange} />

      <div className="bg-white rounded-lg border border-[#e6eef7]">
      {/* Header */}
      <div className="p-6 border-b border-[#e6eef7]">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-semibold text-[#1d2430]">Daftar Produk</h1>
          <div className="flex items-center gap-3">
            {selectedIds.length > 0 && (
              <button
                onClick={() => setShowBulkDelete(true)}
                className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors"
              >
                <span className="inline-flex">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                    <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </span>
                <span>Hapus Dipilih ({selectedIds.length})</span>
              </button>
            )}
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors"
            >
              <span>+</span>
              <span>Tambah</span>
            </button>
          </div>
        </div>
        
        {/* Filter and Search */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-[#1d2430] mr-2">Kategori</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="px-3 py-2 bg-white border border-[#e6eef7] rounded-lg text-sm hover:bg-[#f5f7fb] focus:outline-none"
            >
              <option value="">Semua</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          
          <div className="flex-1 max-w-md">
            <div className="relative">
              <input
                type="text"
                placeholder="Cari Produk"
                className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1d2430] inline-flex">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.1-4.4a7.25 7.25 0 11-14.5 0 7.25 7.25 0 0114.5 0z" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
            <tr>
              <th className="px-4 py-3 text-left">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={allSelected}
                  onChange={(e) => toggleSelectAll(e.target.checked)}
                />
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Foto</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                Nama Produk
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                Satuan
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Kategori</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Modal</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Harga Jual</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center">
                  <div className="flex items-center justify-center gap-3">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#1283e3]"></div>
                    <span className="text-[#7a8190]">Memuat produk...</span>
                  </div>
                </td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-[#7a8190]">
                  Tidak ada produk
                </td>
              </tr>
            ) : (
              filteredProducts
                .filter((product, index, self) => 
                  // Remove duplicates by ID
                  self.findIndex(item => item.id === product.id) === index
                )
                .map((product, index) => (
                  <tr key={`${product.id}-${index}`} className="border-b border-[#f1f5f9] hover:bg-[#f8fafc]">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      className="rounded"
                      checked={selectedIds.includes(product.id)}
                      onChange={(e) => toggleSelect(product.id, e.target.checked)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-200 to-orange-300 flex items-center justify-center">
                      {product.image ? (
                        <img src={product.image} alt={product.product_name} className="w-full h-full object-cover rounded-full" />
                      ) : (
                        <span className="text-[#1d2430] font-semibold">
                          {(product.product_name || "?").trim().charAt(0).toUpperCase() || "?"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      <div className="font-medium text-[#1d2430]">{product.product_name}</div>
                      <div className="text-sm text-[#7a8190]">{product.description || '-'}</div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#7a8190]">{product.unit_name || '-'}</td>
                  <td className="px-4 py-3 text-[#7a8190]">{product.category_name || '-'}</td>
                  <td className="px-4 py-3 text-[#1d2430]">{Number(product.modal_plus_head || 0).toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3 text-[#1d2430]">{Number(product.selling_price || 0).toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {/* Update Button */}
                      <button 
                        onClick={() => handleEditProduct(product)}
                        className="text-[#1d2430] hover:text-black text-sm"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                        </svg>
                      </button>
                      {/* Delete Button */}
                      <button 
                        onClick={() => setDeleteConfirmId(product.id)}
                        className="text-[#1d2430] hover:text-black text-sm"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                          <polyline points="3 6 5 6 21 6"></polyline>
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                          <path d="M10 11v6"></path>
                          <path d="M14 11v6"></path>
                          <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path>
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </div>

      {/* Add Product Modal */}
      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleAddProduct}
      />

      {/* Edit Product Modal */}
      {editingProduct && (
        <AddProductModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingProduct(null);
          }}
          onSave={handleUpdateProduct}
          initialData={{
            id: editingProduct.id,
            name: editingProduct.product_name,
            description: editingProduct.description || '',
            base_cost: 0,
            image: editingProduct.image || '',
            menu_category_id: editingProduct.category_id || '',
            unit_id: editingProduct.unit_id || '',
            hpp: Number(editingProduct.modal_plus_head || 0),
            selling_price: Number(editingProduct.selling_price || 0),
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-black/60 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#1d2430] mb-4">
                Konfirmasi Hapus Produk
              </h3>
              <p className="text-[#7a8190] mb-6">
                Apakah Anda yakin ingin menghapus produk ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f5f7fb] transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={() => handleDeleteProduct(deleteConfirmId)}
                  disabled={isDeleting}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    isDeleting 
                      ? 'bg-gray-400 text-gray-200 cursor-not-allowed' 
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                >
                  {isDeleting ? (
                    <span className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Menghapus...
                    </span>
                  ) : (
                    'Hapus'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDelete && (
        <div className="fixed inset-0 bg-black/60 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
            <div className="p-6 max-h-[70vh] overflow-y-auto">
              <h3 className="text-lg font-semibold text-[#1d2430] mb-3">Konfirmasi Hapus Banyak</h3>
              <p className="text-[#7a8190] mb-4">Produk berikut akan dihapus:</p>
              <ul className="list-disc pl-5 space-y-1 mb-6 text-[#1d2430]">
                {filteredProducts
                  .filter(p => selectedIds.includes(p.id))
                  .filter((product, index, self) => 
                    // Remove duplicates by ID
                    self.findIndex(item => item.id === product.id) === index
                  )
                  .map(p => (
                    <li key={p.id}>{p.product_name}</li>
                  ))}
              </ul>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setShowBulkDelete(false)}
                  className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f5f7fb] transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={isDeleting}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    isDeleting 
                      ? 'bg-gray-400 text-gray-200 cursor-not-allowed' 
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                >
                  {isDeleting ? (
                    <span className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Menghapus {selectedIds.length} Produk...
                    </span>
                  ) : (
                    `Hapus ${selectedIds.length} Produk`
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
