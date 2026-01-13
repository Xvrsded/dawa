"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

// Format currency function
const formatCurrency = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return "Rp. 0";
  return `Rp. ${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
};

// Parse currency function
const parseCurrency = (value: string): number => {
  // Remove "Rp. " and all dots, then parse as number
  const cleanValue = value.replace(/Rp\.\s*/g, '').replace(/\./g, '');
  return cleanValue ? parseInt(cleanValue, 10) : 0;
};

type Recipe = {
  id: string;
  menu_id: string | null;
  name: string | null;
  total_cost: number | null;
  selling_price: number | null;
  head_cost: number | null;
  modal_plus_head: number | null;
  hpp_percent: number | null;
  menu_category_id: string | null;
  created_at: string;
  updated_at: string;
  archived?: boolean | null;
  menu_name?: string | null;
  category_name?: string | null;
};

type RecipeItem = {
  id: string;
  recipe_id: string;
  item_id: string;
  item_name?: string | null;
  unit_id: string | null;
  unit_name?: string | null;
  item_type: 'RAW_MATERIAL' | 'PACKAGING';
  is_optional: boolean;
  parent_item_id?: string | null;
  qty: number | null;
  qty_per_kg: number | null;
  unit_cost_per_kg: number | null;
  cost_per_qty: number | null;
  note?: string | null;
  created_at?: string;
  updated_at?: string;
  archived?: boolean | null;
};

type Bahan = { 
  id: string; 
  nama_bahan: string; 
  unit_id: string | null; 
  stn: string | null;
  sku?: string | null;
  item_category_id?: string | null;
};

type Unit = { id: string; name: string };

type MenuCategory = { id: string; name: string };

type MenuOption = { 
  id: string; 
  name: string; 
  selling_price?: number | null; 
  modal_plus_head?: number | null; 
  category_id?: string | null;
  category_name?: string | null;
  unit_id?: string | null;
  description?: string | null;
  image?: string | null;
};

export default function RecipePage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [items, setItems] = useState<RecipeItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const [bahanList, setBahanList] = useState<Bahan[]>([]);
  const [unitList, setUnitList] = useState<Unit[]>([]);

  const [menuList, setMenuList] = useState<MenuOption[]>([]);
  const [newMenuId, setNewMenuId] = useState("");

  const [newSellingPrice, setNewSellingPrice] = useState("");
  const [newHppPercent, setNewHppPercent] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newRecipeName, setNewRecipeName] = useState("");
  const [newModalPlusHead, setNewModalPlusHead] = useState("");
  const [newTotalCost, setNewTotalCost] = useState("");
  const [newHeadCost, setNewHeadCost] = useState("");

  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);
  
  // State for search filter
  const [searchFilter, setSearchFilter] = useState("");

  // Reset fields if selected product is no longer available
  useEffect(() => {
    if (newMenuId) {
      const availableProducts = getAvailableProducts();
      const isProductAvailable = availableProducts.some(m => m.id === newMenuId);
      
      if (!isProductAvailable) {
        setNewMenuId("");
        setNewSellingPrice("");
        setNewModalPlusHead("");
        setNewRecipeName("");
        setNewCategoryId("");
        setNewHppPercent("");
        setNewTotalCost("");
        setNewHeadCost("");
      } else {
        // Product is available, ensure category is auto-filled if empty
        const selectedProduct = menuList.find(m => m.id === newMenuId);
        if (selectedProduct && !newCategoryId) {
          setNewCategoryId(selectedProduct.category_id || "");
        }
      }
    }
  }, [menuList, recipes, newMenuId, newCategoryId]);

  // State for storing original recipe data during edit estimation
  const [originalRecipeData, setOriginalRecipeData] = useState<{
    name: string | null;
    selling_price: number | null;
    modal_plus_head: number | null;
    total_cost: number | null;
    head_cost: number | null;
    hpp_percent: number | null;
    menu_category_id: string | null;
  } | null>(null);

  const [newItem, setNewItem] = useState<{
    item_id: string;
    unit_id: string;
    item_type: 'RAW_MATERIAL' | 'PACKAGING';
    is_optional: boolean;
    parent_item_id: string;
    qty: string;
    qty_per_kg: string;
    unit_cost_per_kg: string;
    cost_per_qty: string;
    note: string;
  }>({ 
    item_id: "", 
    unit_id: "", 
    item_type: 'RAW_MATERIAL',
    is_optional: false,
    parent_item_id: "",
    qty: "", 
    qty_per_kg: "", 
    unit_cost_per_kg: "", 
    cost_per_qty: "",
    note: ""
  });

  const [pendingDelete, setPendingDelete] = useState<Recipe | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  
  // Loading and feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');
  const [pendingDeleteItemId, setPendingDeleteItemId] = useState<string | null>(null);
  const [originalEditItem, setOriginalEditItem] = useState<RecipeItem | null>(null);
  const [isDeletingRecipe, setIsDeletingRecipe] = useState(false);

  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [editMenuId, setEditMenuId] = useState("");
  const [editSellingPrice, setEditSellingPrice] = useState("");
  const [editModalPlusHead, setEditModalPlusHead] = useState("");
  const [editHppPercent, setEditHppPercent] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [originalEditRecipe, setOriginalEditRecipe] = useState<Recipe | null>(null);
  const [isSavingRecipe, setIsSavingRecipe] = useState(false);
  const [isCreatingRecipe, setIsCreatingRecipe] = useState(false);
  const [editMenuCategoryId, setEditMenuCategoryId] = useState("");
  const [editUnitId, setEditUnitId] = useState("");
  const [estimationSourceRecipe, setEstimationSourceRecipe] = useState<Recipe | null>(null); // NEW: Store estimation source

  const [itemCategories, setItemCategories] = useState<{id: string; name: string}[]>([]);
  const [recipeItemCategorySettings, setRecipeItemCategorySettings] = useState<Record<string, boolean>>({});
  const [originalCategorySettings, setOriginalCategorySettings] = useState<Record<string, boolean>>({});
  const [isSavingCategories, setIsSavingCategories] = useState(false);

  // Only auto-fill category when editMenuId changes and editCategoryId is empty
  useEffect(() => {
    if (editingRecipe && editMenuId && !editCategoryId) {
      const selectedMenu = menuList.find((m) => m.id === editMenuId);
      if (selectedMenu) {
        setEditCategoryId(selectedMenu.category_id || "");
      }
    }
  }, [editMenuId, menuList, editingRecipe, editCategoryId]);

  // Check if category settings have changed
  const hasCategoryChanges = useMemo(() => {
    const currentKeys = Object.keys(recipeItemCategorySettings);
    const originalKeys = Object.keys(originalCategorySettings);
    
    // Check if number of categories is different
    if (currentKeys.length !== originalKeys.length) return true;
    
    // Check if any value has changed
    return currentKeys.some(key => 
      recipeItemCategorySettings[key] !== originalCategorySettings[key]
    );
  }, [recipeItemCategorySettings, originalCategorySettings]);

  // Check if edit form has changes
  const hasEditChanges = useMemo(() => {
    if (!editingItemId || !originalEditItem) return false;
    
    // Compare all relevant fields
    const fieldsToCompare: (keyof RecipeItem)[] = [
      'item_id', 'unit_id', 'item_type', 'is_optional', 
      'parent_item_id', 'qty', 'qty_per_kg', 'unit_cost_per_kg', 
      'cost_per_qty', 'note'
    ];
    
    return fieldsToCompare.some(field => {
      const originalValue = originalEditItem[field];
      const currentValue = newItem[field as keyof typeof newItem];
      
      // Handle null/undefined and string conversion
      const originalStr = originalValue != null ? String(originalValue) : '';
      const currentStr = currentValue != null ? String(currentValue) : '';
      
      return originalStr !== currentStr;
    });
  }, [editingItemId, originalEditItem, newItem]);

  // Check if recipe edit form has changes
  const hasRecipeEditChanges = useMemo(() => {
    if (!editingRecipe || !originalEditRecipe) {
      return false;
    }
    
    // Helper function to normalize price values
    const normalizePrice = (value: any): string => {
      if (!value) return '0';
      // Remove currency formatting and convert to number, then back to string
      const cleanValue = String(value).replace(/Rp\.\s*/g, '').replace(/\./g, '');
      return String(Number(cleanValue) || 0);
    };
    
    const fields = [
      { key: 'menu_id', current: editMenuId || '', original: originalEditRecipe.menu_id || '' },
      { key: 'name', current: editingRecipe.name || '', original: originalEditRecipe.name || '' },
      { key: 'selling_price', current: normalizePrice(editSellingPrice), original: normalizePrice(originalEditRecipe.selling_price) },
      { key: 'modal_plus_head', current: normalizePrice(editModalPlusHead), original: normalizePrice(originalEditRecipe.modal_plus_head) },
      { key: 'total_cost', current: normalizePrice(editingRecipe.total_cost), original: normalizePrice(originalEditRecipe.total_cost) },
      { key: 'head_cost', current: normalizePrice(editingRecipe.head_cost), original: normalizePrice(originalEditRecipe.head_cost) },
      { key: 'hpp_percent', current: editHppPercent || '0', original: String(originalEditRecipe.hpp_percent || '0') },
      { key: 'menu_category_id', current: editCategoryId || '', original: originalEditRecipe.menu_category_id || '' },
    ];
    
    return fields.some(({ current, original }) => {
      return current !== original;
    });
  }, [editingRecipe, originalEditRecipe, editMenuId, editSellingPrice, editModalPlusHead, editHppPercent, editCategoryId]);

  // Filter bahan list based on allowed recipe item categories
  const filteredBahanList = useMemo(() => {
    if (!bahanList.length || Object.keys(recipeItemCategorySettings).length === 0) {
      return bahanList;
    }

    // Get allowed category IDs
    const allowedCategoryIds = Object.entries(recipeItemCategorySettings)
      .filter(([_, allowed]) => allowed)
      .map(([categoryId]) => categoryId);

    if (allowedCategoryIds.length === 0) {
      return []; // No categories allowed, return empty list
    }

    // Filter bahan based on allowed categories
    return bahanList.filter((bahan) => {
      // If bahan has item_category_id, check if it's allowed
      if (bahan.item_category_id) {
        return allowedCategoryIds.includes(bahan.item_category_id);
      }
      // If no category specified, include it (for backward compatibility)
      return true;
    });
  }, [bahanList, recipeItemCategorySettings]);

  // Check if new recipe form is valid
  const isNewRecipeFormValid = useMemo(() => {
    return !!(
      newMenuId &&
      newRecipeName &&
      newSellingPrice &&
      newModalPlusHead &&
      newHppPercent &&
      newTotalCost &&
      newHeadCost &&
      newCategoryId
    );
  }, [newMenuId, newRecipeName, newSellingPrice, newModalPlusHead, newHppPercent, newTotalCost, newHeadCost, newCategoryId]);

  // Get placeholder text for empty fields
  const getNewRecipeFieldPlaceholder = (fieldName: string) => {
    switch (fieldName) {
      case 'newMenuId': return 'Pilih produk terlebih dahulu';
      case 'newRecipeName': return 'Masukkan nama recipe';
      case 'newSellingPrice': return 'Masukkan harga jual';
      case 'newModalPlusHead': return 'Masukkan harga modal';
      case 'newHppPercent': return 'Masukkan HPP %';
      case 'newTotalCost': return 'Masukkan total harga';
      case 'newHeadCost': return 'Masukkan head harga';
      case 'newCategoryId': return 'Pilih kategori';
      default: return 'Field ini harus diisi';
    }
  };

  // Check if all categories are disabled
  const allCategoriesDisabled = useMemo(() => {
    if (Object.keys(recipeItemCategorySettings).length === 0) return false;
    
    const allowedCount = Object.values(recipeItemCategorySettings).filter(allowed => allowed).length;
    return allowedCount === 0;
  }, [recipeItemCategorySettings]);

  // Search functionality for items
  const [itemSearchQuery, setItemSearchQuery] = useState("");
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  // Update dropdown position when shown (no longer needed for absolute positioning)
  const updateDropdownPosition = () => {
    // Dropdown now uses absolute positioning relative to parent container
    // No need for complex positioning calculations
  };

  // Helper function to toggle accordion
  const toggleAccordion = (itemId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  // Helper function to get display name for items
  const getItemDisplayName = (item: any, hasChildren: boolean = false) => {
    const baseName = item.item_name || 'Unknown';
    // Only add "Default" suffix if there are optional children
    return hasChildren ? `${baseName} Default` : baseName;
  };

  // Helper function to get optional item display name
  const getOptionalItemDisplayName = (item: any, optionalIndex: number) => {
    const baseName = item.item_name || 'Unknown';
    return optionalIndex === 1 ? `${baseName} Optional` : `${baseName} Optional ${optionalIndex}`;
  };

  // Group items by parent relationships
  const getGroupedItems = () => {
    const defaultItems = items.filter(item => !item.is_optional);
    const optionalItems = items.filter(item => item.is_optional);
    
    
    return defaultItems.map(defaultItem => {
      const childItems = optionalItems.filter(item => 
        item.parent_item_id === defaultItem.id && 
        !item.archived
      );
      
      
      return {
        default: defaultItem,
        children: childItems
      };
    });
  };

  // Check if recipe has any default items
  const hasDefaultItems = useMemo(() => {
    return items.some(item => !item.is_optional && !item.archived);
  }, [items]);

  // Check if recipe has default packaging item
  const hasDefaultPackaging = useMemo(() => {
    return items.some(item => 
      !item.is_optional && 
      item.item_type === 'PACKAGING' && 
      !item.archived
    );
  }, [items]);

  // Check if recipe has default raw material item
  const hasDefaultRawMaterial = useMemo(() => {
    return items.some(item => 
      !item.is_optional && 
      item.item_type === 'RAW_MATERIAL' && 
      !item.archived
    );
  }, [items]);

  // Auto-reset to default type when no default items exist for specific type
  useEffect(() => {
    if (newItem.item_type === 'RAW_MATERIAL' && !hasDefaultRawMaterial && newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: false,
        parent_item_id: ""
      }));
    }
  }, [newItem.item_type, hasDefaultRawMaterial, newItem.is_optional]);

  useEffect(() => {
    if (newItem.item_type === 'PACKAGING' && !hasDefaultPackaging && newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: false,
        parent_item_id: ""
      }));
    }
  }, [newItem.item_type, hasDefaultPackaging, newItem.is_optional]);

  // Auto-set to optional when packaging type is selected and default packaging exists
  useEffect(() => {
    if (newItem.item_type === 'PACKAGING' && hasDefaultPackaging && !newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: true
      }));
    }
  }, [newItem.item_type, hasDefaultPackaging, newItem.is_optional]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      // Check if click is outside dropdown and input
      const dropdownElement = document.querySelector('[data-dropdown="items"]');
      const inputElement = inputRef.current;
      
      if (dropdownElement && !dropdownElement.contains(target) && 
          inputElement && !inputElement.contains(target)) {
        setShowItemDropdown(false);
      }
    };

    if (showItemDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showItemDropdown]);

  const filteredItems = useMemo(() => {
    if (!itemSearchQuery) return filteredBahanList;
    
    const query = itemSearchQuery.toLowerCase();
    return filteredBahanList.filter((bahan) => 
      bahan.nama_bahan.toLowerCase().includes(query) ||
      (bahan.sku && bahan.sku.toLowerCase().includes(query))
    );
  }, [filteredBahanList, itemSearchQuery]);

  // Filter out items already used in current recipe
  const availableItems = useMemo(() => {
    const usedItemIds = items.map(item => item.item_id).filter(Boolean);
    return filteredItems.filter(bahan => !usedItemIds.includes(bahan.id));
  }, [filteredItems, items]);

  // Helper function to format Rupiah
  const formatRupiah = (amount: number | null | undefined) => {
    if (amount === null || amount === undefined) return 'Rp. 0';
    return `Rp. ${amount.toLocaleString('id-ID')}`;
  };

  // Helper function to get display format for item type and optional status
  const getItemDisplay = (item: RecipeItem, allItems: RecipeItem[]) => {
    const typeName = item.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan';
    
    if (!item.is_optional) {
      return `Default ${typeName} ${item.item_name || ''}`;
    }
    
    if (item.parent_item_id) {
      // Find all siblings with same parent
      const siblings = allItems.filter(i => i.parent_item_id === item.parent_item_id);
      const sortedSiblings = siblings.sort((a, b) => 
        new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      );
      const index = sortedSiblings.findIndex(sibling => sibling.id === item.id) + 1;
      return `Optional ${typeName} ${item.item_name || ''} ${index}`;
    }
    
    return `Optional ${typeName} ${item.item_name || ''}`;
  };

  const handleItemSelect = (item: any) => {
    setNewItem((s) => ({
      ...s,
      item_id: item.id,
      unit_id: item.unit_id || s.unit_id || "",
    }));
    setItemSearchQuery(item.nama_bahan);
    setShowItemDropdown(false);
  };

  // Update search query when editing item changes
  useEffect(() => {
    if (editingItemId) {
      const editingItem = items.find(item => item.id === editingItemId);
      if (editingItem && editingItem.item_name) {
        setItemSearchQuery(editingItem.item_name);
      }
    }
  }, [editingItemId, items]);

  // Helper function to check if recipe has valid data
  const hasValidRecipeData = (recipe: any) => {
    return recipe && (
      recipe.name !== null && 
      recipe.name !== undefined && 
      recipe.name.trim() !== '' &&
      recipe.total_cost !== null && 
      recipe.total_cost !== undefined && 
      recipe.head_cost !== null && 
      recipe.head_cost !== undefined && 
      recipe.hpp_percent !== null && 
      recipe.hpp_percent !== undefined
    );
  };

  // Helper function to get available products for selection
  const getAvailableProducts = (currentRecipeId?: string) => {
    const available = menuList
      .filter((m, index, self) => 
        // Remove duplicates by ID
        self.findIndex(item => item.id === m.id) === index
      )
      .filter((m) => {
        const recipe = recipes.find((r) => r.menu_id === m.id);
        
        // Allow if: no recipe, recipe is incomplete, or it's the current recipe being edited
        if (!recipe) return true;
        if (recipe.id === currentRecipeId) return true;
        
        // Check if recipe has ALL required fields (name, total_cost, head_cost, hpp_percent)
        // AND recipe is not archived
        const hasCompleteRecipe = (
          recipe.name !== null && 
          recipe.name !== undefined && 
          recipe.name.trim() !== '' &&
          recipe.total_cost !== null && 
          recipe.total_cost !== undefined && 
          recipe.head_cost !== null && 
          recipe.head_cost !== undefined && 
          recipe.hpp_percent !== null && 
          recipe.hpp_percent !== undefined &&
          recipe.archived !== true // Must be false
        );
        
        // For both create and edit mode, only allow if recipe is incomplete or archived
        return !hasCompleteRecipe;
      });
    
    return available;
  };

  // Filter recipes to only show those with required fields filled or with null menu_id, and apply search filter
  const filteredRecipes = recipes.filter((r: any) => {
    // Always show recipes with archived = false
    if (r.archived === true) return false;
    
    // Apply search filter - search in both menu_name and recipe name
    if (searchFilter && searchFilter.trim() !== '') {
      const searchTerm = searchFilter.toLowerCase().trim();
      const menuNameMatch = (r.menu_name || '').toLowerCase().includes(searchTerm);
      const recipeNameMatch = (r.name || '').toLowerCase().includes(searchTerm);
      
      if (!menuNameMatch && !recipeNameMatch) {
        return false;
      }
    }
    
    // For recipes with menu_id = null, only check basic fields
    if (r.menu_id === null) {
      return r.name !== null && 
             r.name !== undefined && 
             r.name.trim() !== '';
    }
    
    // For recipes with menu_id, check all required fields
    return r.name !== null && 
           r.name !== undefined && 
           r.name.trim() !== '' &&
           r.total_cost !== null && 
           r.total_cost !== undefined && 
           r.head_cost !== null && 
           r.head_cost !== undefined && 
           r.hpp_percent !== null && 
           r.hpp_percent !== undefined;
  });

  // Handle product selection and auto-fill fields for create mode
  const handleProductSelect = (menuId: string) => {
    setNewMenuId(menuId);
    
    if (menuId) {
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);
      
      if (selectedProduct) {
        // Auto-fill selling price and modal from recipe data (if exists)
        if (existingRecipe) {
          setNewSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setNewModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
        } else {
          // Clear fields if no existing recipe
          setNewSellingPrice("");
          setNewModalPlusHead("");
        }
        
        // Set recipe name with "Resep {ProductName}" format
        setNewRecipeName(`Resep ${selectedProduct.name || ""}`);
        // Auto-fill category from menu data
        setNewCategoryId(selectedProduct.category_id || "");
      } else {
        // Product not found
      }
    } else {
      // Clear all fields when no product selected
      setNewSellingPrice("");
      setNewModalPlusHead("");
      setNewRecipeName("");
      setNewCategoryId("");
      setNewHppPercent("");
      setNewTotalCost("");
      setNewHeadCost("");
    }
  };

  // Handle product selection and auto-fill fields for edit mode
  const handleEditProductSelect = async (menuId: string) => {
    const oldMenuId = editMenuId;
    setEditMenuId(menuId);
    
    if (menuId && oldMenuId && oldMenuId !== menuId && editingRecipe) {
      // Store original data for potential cancel
      setOriginalRecipeData({
        name: editingRecipe.name,
        selling_price: editingRecipe.selling_price,
        modal_plus_head: editingRecipe.modal_plus_head,
        total_cost: editingRecipe.total_cost,
        head_cost: editingRecipe.head_cost,
        hpp_percent: editingRecipe.hpp_percent,
        menu_category_id: editingRecipe.menu_category_id,
      });
      
      // Show estimation data from new product's recipe
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);
      
      if (selectedProduct) {
        // Update recipe name with new product name (always 'Resep {ProductName}')
        setEditingRecipe(prev => prev ? {...prev, name: `Resep ${selectedProduct.name || ""}`} : null);
        
        // Auto-fill selling price and modal from new product's recipe (estimation)
        if (existingRecipe) {
          setEditSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setEditModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
          setEstimationSourceRecipe(existingRecipe); // Store the estimation source recipe
        } else {
          // Clear fields if no existing recipe for new product
          setEditSellingPrice("");
          setEditModalPlusHead("");
          setEstimationSourceRecipe(null); // Clear estimation source
        }
        
        // Always show the product's default category (user can change it if they want)
        // But only if editCategoryId is currently empty to avoid overriding user selection
        if (!editCategoryId) {
          setEditCategoryId(selectedProduct.category_id || "");
        }
      } else {
        // Product not found
      }
    } else {
      // Normal selection without change
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);
      
      if (selectedProduct) {
        // Auto-fill selling price and modal from recipe data (if exists)
        if (existingRecipe) {
          setEditSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setEditModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
        } else {
          // Clear fields if no existing recipe
          setEditSellingPrice("");
          setEditModalPlusHead("");
        }
        
        // Update recipe name with "Resep {ProductName}" format
        setEditingRecipe(prev => prev ? {...prev, name: `Resep ${selectedProduct.name || ""}`} : null);
        // Auto-fill category from menu data
        setEditCategoryId(selectedProduct.category_id || "");
      } else {
        // Product not found
      }
    }
    
    if (!menuId) {
      // Clear all fields when no product selected
      setEditSellingPrice("");
      setEditModalPlusHead("");
      setEditCategoryId("");
      if (editingRecipe) {
        setEditingRecipe(prev => prev ? {...prev, name: ""} : null);
      }
    }
  };
  const getPlaceholderText = () => {
    if (loading) return "Memuat...";
    
    const availableProducts = getAvailableProducts();
    
    if (menuList.length === 0) return "Tidak ada Data";
    if (availableProducts.length === 0 && menuList.length > 0) return "Produk telah digunakan di semua Recipe!";
    return "Pilih produk";
  };
  const formatSellingPrice = (value: number | null): string => {
    return value !== null && value !== undefined ? value.toString() : "";
  };

  const formatModalPlusHead = (value: number | null): string => {
    return value !== null && value !== undefined ? value.toString() : "";
  };

  const fetchItemCategories = async () => {
    try {
      const res = await fetch("/api/item-category");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat kategori bahan");
      const categories = Array.isArray(json) ? json : [];
      setItemCategories(categories);
      
      // Auto-create recipe item category settings for new categories
      if (categories.length > 0) {
        const res = await fetch("/api/recipe-item-category/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category_ids: categories.map(c => c.id) })
        });
        
        if (res.ok) {
          // Fetch current settings after sync
          fetchRecipeItemCategorySettings();
        }
      }
    } catch (e: any) {
      console.error("Error fetching item categories:", e?.message);
    }
  };

  const fetchRecipeItemCategorySettings = async () => {
    try {
      const res = await fetch("/api/recipe-item-category");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat pengaturan kategori");
      
      const settings = Array.isArray(json) ? json : [];
      const settingsMap = settings.reduce((acc: Record<string, boolean>, setting: any) => {
        acc[setting.item_category_id] = setting.allow_for_recipe;
        return acc;
      }, {});
      
      setRecipeItemCategorySettings(settingsMap);
      setOriginalCategorySettings(settingsMap); // Store original settings
    } catch (e: any) {
      console.error("Error fetching recipe item category settings:", e?.message);
    }
  };

  const saveRecipeItemCategorySettings = async () => {
    // Prevent spam clicks
    if (isSavingCategories) return;
    
    setIsSavingCategories(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menyimpan pengaturan kategori...');
    
    try {
      const payload = Object.entries(recipeItemCategorySettings).map(([item_category_id, allow_for_recipe]) => ({
        item_category_id,
        allow_for_recipe
      }));
      
      const res = await fetch("/api/recipe-item-category", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload })
      });
      
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error || "Gagal menyimpan pengaturan");
      }
      
      // Update original settings after successful save
      setOriginalCategorySettings({...recipeItemCategorySettings});
      
      // Success feedback
      showFeedback('success', 'Pengaturan kategori berhasil disimpan!');
      
    } catch (e: any) {
      showFeedback('error', e?.message || "Gagal menyimpan pengaturan kategori");
    } finally {
      setIsSavingCategories(false);
    }
  };

  const fetchRecipes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/recipe?source=recipe_page");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat resep");
      const list = Array.isArray(json) ? json : [];
      setRecipes(list);
      if (!selected && list.length > 0) {
        setSelected(list[0]);
      }
    } catch (e: any) {
      setError(e?.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  const startEditRecipe = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    
    // Get menu data to extract menu_category_id
    const selectedMenu = menuList.find((m) => m.id === recipe.menu_id);
    
    // Set editCategoryId from recipe category_name or menu category
    const foundCategory = menuCategories.find((c) => c.name === (recipe.category_name || ""));
    const categoryId = foundCategory?.id || selectedMenu?.category_id || "";
    
    // Store original recipe with consistent menu_category_id
    const originalRecipeWithCategory = {
      ...recipe,
      menu_category_id: categoryId // Ensure menu_category_id is consistent
    };
    setOriginalEditRecipe(originalRecipeWithCategory);
    
    setEditMenuId(recipe.menu_id ?? "");
    setEditSellingPrice(formatSellingPrice(recipe.selling_price));
    setEditModalPlusHead(formatModalPlusHead(recipe.modal_plus_head));
    setEditHppPercent(recipe.hpp_percent ? String(recipe.hpp_percent) : "");
    
    if (selectedMenu) {
      setEditMenuCategoryId(selectedMenu.category_id || "");
    }
    
    setEditCategoryId(categoryId);
  };

  const cancelEditRecipe = () => {
    // If we have original data (estimation mode), restore it
    if (originalRecipeData && editingRecipe) {
      setEditingRecipe(prev => prev ? {
        ...prev,
        name: originalRecipeData.name,
        selling_price: originalRecipeData.selling_price,
        modal_plus_head: originalRecipeData.modal_plus_head,
        total_cost: originalRecipeData.total_cost,
        head_cost: originalRecipeData.head_cost,
        hpp_percent: originalRecipeData.hpp_percent,
        menu_category_id: originalRecipeData.menu_category_id,
      } : null);
      
      setEditSellingPrice(originalRecipeData.selling_price ? String(originalRecipeData.selling_price) : "");
      setEditModalPlusHead(originalRecipeData.modal_plus_head ? String(originalRecipeData.modal_plus_head) : "");
      setEditCategoryId(originalRecipeData.menu_category_id || "");
      
      // Clear original data
      setOriginalRecipeData(null);
    } else {
      // Normal cancel
      setEditingRecipe(null);
      setEditMenuId("");
      setEditSellingPrice("");
      setEditModalPlusHead("");
      setEditHppPercent("");
      setEditCategoryId("");
      setEditMenuCategoryId("");
    }
    
    // Clear original edit recipe data
    setOriginalEditRecipe(null);
  };

  const saveEditRecipe = async () => {
    if (!editingRecipe || isSavingRecipe) return;
    
    // Check if there are any changes
    if (!hasRecipeEditChanges) {
      showFeedback('error', 'Tidak ada perubahan data untuk disimpan');
      return;
    }
    
    // Prevent spam clicks
    setIsSavingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menyimpan perubahan resep...');
    
    try {
      const selling_price = editSellingPrice ? Number(editSellingPrice) : null;
      const modal_plus_head = editModalPlusHead ? Number(editModalPlusHead) : null;
      const hpp_percent = editHppPercent ? Number(editHppPercent) : null;
      
      // Check if product was changed (we have original data AND menu_id actually changed)
      if (originalRecipeData && editMenuId !== editingRecipe.menu_id) {
        
        // STEP 1: Create new recipe for old product with ORIGINAL data (not estimation)
        const oldProduct = menuList.find(m => m.id === editingRecipe.menu_id);
        if (oldProduct) {
          const newRecipeResponse = await fetch("/api/recipe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              menu_id: editingRecipe.menu_id, // Use current recipe's menu_id (old product)
              name: originalRecipeData.name || `Resep ${oldProduct.name || ""}`,
              selling_price: originalRecipeData.selling_price, // ORIGINAL data
              modal_plus_head: originalRecipeData.modal_plus_head, // ORIGINAL data
              // Other fields null for old product recipe
              total_cost: null,
              head_cost: null,
              hpp_percent: null,
            }),
          });
          
          if (newRecipeResponse.ok) {
            const newRecipe = await newRecipeResponse.json();
            
            // Copy recipe_items from old recipe to new recipe
            try {
              const itemsResponse = await fetch(`/api/recipe-items?recipe_id=${editingRecipe.id}&source=recipe_page&include_archived=true`);
              const oldItems = await itemsResponse.json();
              
              if (Array.isArray(oldItems) && oldItems.length > 0) {
                
                // Store oldItems in a variable for later use
                (window as any).tempOldItems = oldItems;
              }
            } catch (error) {
              console.error('Error copying recipe items:', error);
            }
          }
        }
        
        // STEP 2: Soft delete old recipe and its recipe_items
        await fetch("/api/recipe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingRecipe.id }),
        });
        
        // STEP 3: Create new recipe with new product data (estimation becomes actual)
        const newProduct = menuList.find(m => m.id === editMenuId);
        if (newProduct) {
          const finalRecipeResponse = await fetch("/api/recipe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              menu_id: editMenuId,
              name: `Resep ${newProduct.name || ""}`,
              selling_price: selling_price, // Use estimation value
              modal_plus_head: modal_plus_head, // Use estimation value
              total_cost: editingRecipe.total_cost, // Keep original
              head_cost: editingRecipe.head_cost, // Keep original
              hpp_percent: editingRecipe.hpp_percent, // Keep original
              menu_category_id: editCategoryId || null,
            }),
          });
          
          if (finalRecipeResponse.ok) {
            const finalRecipe = await finalRecipeResponse.json();
            
            // Copy recipe_items to final recipe (new product) - USE STORED OLD ITEMS
            try {
              const oldItems = (window as any).tempOldItems || [];
              
              if (Array.isArray(oldItems) && oldItems.length > 0) {
                
                // First, create all default items and build mapping
                const defaultItems = oldItems.filter(item => !item.is_optional);
                const itemIdMapping: { [key: string]: string } = {};
                
                for (const item of defaultItems) {
                  const newItemData = {
                    recipe_id: finalRecipe.id, // Use finalRecipe.id instead of newRecipe.id
                    item_id: item.item_id,
                    unit_id: item.unit_id,
                    item_type: item.item_type,
                    is_optional: false, // Ensure default items stay default
                    parent_item_id: null, // Default items have no parent
                    qty: item.qty,
                    qty_per_kg: item.qty_per_kg,
                    unit_cost_per_kg: item.unit_cost_per_kg,
                    cost_per_qty: item.cost_per_qty,
                    note: item.note,
                  };
                  
                  const response = await fetch("/api/recipe-items", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newItemData),
                  });
                  
                  if (response.ok) {
                    const newItem = await response.json();
                    itemIdMapping[item.id] = newItem.id;
                  }
                }
                
                // Then, create optional items with mapped parent IDs
                const optionalItems = oldItems.filter(item => item.is_optional);
                for (const item of optionalItems) {
                  // Find the original parent item and map it to new parent
                  const originalParentId = item.parent_item_id;
                  const newParentId = itemIdMapping[originalParentId || ''] || null;
                  
                  const newItemData = {
                    recipe_id: finalRecipe.id, // Use finalRecipe.id instead of newRecipe.id
                    item_id: item.item_id,
                    unit_id: item.unit_id,
                    item_type: item.item_type,
                    is_optional: true, // Ensure optional items stay optional
                    parent_item_id: newParentId, // Use mapped parent ID
                    qty: item.qty,
                    qty_per_kg: item.qty_per_kg,
                    unit_cost_per_kg: item.unit_cost_per_kg,
                    cost_per_qty: item.cost_per_qty,
                    note: item.note,
                  };
                  
                  await fetch("/api/recipe-items", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newItemData),
                  });
                }
                
                delete (window as any).tempOldItems;
              }
            } catch (error) {
              console.error('Error creating recipe items in final recipe:', error);
            }
            
            // Update local state
            setRecipes((prev) =>
              prev.map((r) =>
                r.id === editingRecipe.id
                  ? {
                      ...r,
                      id: finalRecipe.id, // Update to new recipe ID
                      menu_id: editMenuId,
                      name: `Resep ${newProduct.name || ""}`, // Always 'Resep {ProductName}'
                      selling_price,
                      modal_plus_head,
                      menu_category_id: editCategoryId || null,
                    }
                  : r
              )
            );
            
            // Update selected state to point to the new recipe for the new product
            setSelected((prev) => {
              const newSelected = prev?.id === editingRecipe.id 
                ? {
                    ...prev,
                    id: finalRecipe.id, // Update to new recipe ID
                    menu_id: editMenuId,
                    name: `Resep ${newProduct.name || ""}`, // Always 'Resep {ProductName}'
                    selling_price,
                    modal_plus_head,
                    menu_category_id: editCategoryId || null,
                  }
                : prev;
              return newSelected;
            });
            
            // Immediately fetch recipe items for the new selected recipe
            fetchRecipeItems(finalRecipe.id);
          }
        }
      } else {
        // Check if category changed (but product remains the same)
        // Get current category from the menu (not from recipe)
        const currentMenu = menuList.find(m => m.id === editingRecipe.menu_id);
        const currentCategoryId = currentMenu?.category_id || null;
        
        // Category changed if: product stays same AND category actually changes
        const categoryChanged = 
          editMenuId === editingRecipe.menu_id && // Product stays the same
          currentCategoryId !== editCategoryId && // Category actually changes
          editCategoryId !== null; // New category is selected
        
        if (categoryChanged) {
          
          // STEP 1: Soft delete old menu and create new menu with new category
          const currentProduct = menuList.find(m => m.id === editingRecipe.menu_id);
          if (currentProduct) {
            
            const newMenuResponse = await fetch("/api/menu", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                unit_id: currentProduct.unit_id || null, // Copy from old menu
                menu_category_id: editCategoryId || null, // New category
                name: currentProduct.name || "", // Copy exact name from old menu (no 'Resep' prefix)
                description: currentProduct.description || null, // Copy from old menu
                image: currentProduct.image || null, // Copy from old menu
              }),
            });
            
            if (newMenuResponse.ok) {
              const newMenu = await newMenuResponse.json();
              
              // Soft delete old menu
              try {
                // Try PUT method first (for updating archived field)
                let softDeleteResponse = await fetch("/api/menu", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: editingRecipe.menu_id,
                    archived: true,
                  }),
                });
                
                // If PUT fails, try DELETE method
                if (!softDeleteResponse.ok) {
                  softDeleteResponse = await fetch(`/api/menu?id=${editingRecipe.menu_id}`, {
                    method: "DELETE",
                  });
                }
                
                // If both fail, try POST to archive endpoint
                if (!softDeleteResponse.ok) {
                  softDeleteResponse = await fetch("/api/menu/archive", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: editingRecipe.menu_id,
                    }),
                  });
                }
                
                if (!softDeleteResponse.ok) {
                  const errorData = await softDeleteResponse.json().catch(() => ({}));
                  console.error('All soft delete methods failed for menu:', errorData);
                  console.error('Response status:', softDeleteResponse.status);
                  throw new Error(`Failed to soft delete menu: ${errorData?.error || 'Unknown error'}`);
                }
                
              } catch (error) {
                console.error('Error soft deleting menu:', error);
                // Continue with the process even if soft delete fails
                // but log the error for debugging
              }
              
              // STEP 2: Soft delete old recipe and create new recipe with new menu_id
              const newRecipeResponse = await fetch("/api/recipe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  menu_id: newMenu.id, // New menu_id
                  name: `Resep ${currentProduct.name || ""}`,
                  total_cost: editingRecipe.total_cost,
                  selling_price,
                  head_cost: editingRecipe.head_cost,
                  modal_plus_head,
                  hpp_percent: editingRecipe.hpp_percent,
                }),
              });
              
              if (newRecipeResponse.ok) {
                const newRecipe = await newRecipeResponse.json();
                
                // Soft delete old recipe
                await fetch("/api/recipe", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: editingRecipe.id,
                    archived: true,
                  }),
                });
                
                // STEP 3: Soft delete old recipe_items and create new ones with new recipe_id
                try {
                  const itemsResponse = await fetch(`/api/recipe-items?recipe_id=${editingRecipe.id}&source=recipe_page`);
                  const oldItems = await itemsResponse.json();
                  
                  if (Array.isArray(oldItems) && oldItems.length > 0) {
                    
                    // Soft delete old recipe_items
                    for (const item of oldItems) {
                      await fetch("/api/recipe-items", {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          id: item.id,
                          archived: true,
                        }),
                      });
                    }
                    
                    // Create new recipe_items with new recipe_id
                    if (!Array.isArray(oldItems) || oldItems.length === 0) {
                      // No recipe_items to migrate
                    } else {
                      // Create mapping of old item IDs to new item IDs
                      const itemIdMapping: Record<string, string> = {};
                      
                      // First, create all default items and store the mapping
                      const defaultItems = oldItems.filter(item => !item.is_optional);
                      for (const item of defaultItems) {
                        const recipeItemData: Partial<RecipeItem> = {
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_id: item.unit_id, // Keep original unit_id from old item
                          item_type: item.item_type || 'RAW_MATERIAL', // Default to RAW_MATERIAL if missing
                          is_optional: item.is_optional || false,
                          parent_item_id: item.parent_item_id && item.parent_item_id !== '' ? item.parent_item_id : null,
                          qty: item.qty || 0,
                          qty_per_kg: item.qty_per_kg || 0,
                          unit_cost_per_kg: item.unit_cost_per_kg || 0,
                          cost_per_qty: item.cost_per_qty || 0,
                          note: item.note || null,
                        };
                        
                        const response = await fetch("/api/recipe-items", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(recipeItemData),
                        });
                        
                        if (response.ok) {
                          const newItem = await response.json();
                          itemIdMapping[item.id] = newItem.id;
                        }
                      }
                      
                      // Then, create optional items with updated parent_item_id
                      const optionalItems = oldItems.filter(item => item.is_optional);
                      
                      for (const item of optionalItems) {
                        // Check if the parent_item_id exists in mapping
                        const hasValidParent = itemIdMapping.hasOwnProperty(item.parent_item_id || '');
                        let newParentId = hasValidParent ? itemIdMapping[item.parent_item_id || ''] : null;
                        
                        // If parent is not found in mapping, try to find a default item with the same name
                        if (!hasValidParent && item.parent_item_id) {
                          // First try: Find default item with same name
                          let parentItem = oldItems.find(oldItem => 
                            !oldItem.is_optional && 
                            oldItem.item_name === item.item_name
                          );
                          
                          // Second try: If not found, distribute optional items to available default items
                          if (!parentItem) {
                            const defaultItems = oldItems.filter(oldItem => !oldItem.is_optional);
                            const optionalIndex = optionalItems.findIndex(optItem => optItem.id === item.id);
                            
                            // Distribute optional items evenly across default items
                            const targetDefaultIndex = optionalIndex % defaultItems.length;
                            parentItem = defaultItems[targetDefaultIndex];
                          }
                          
                          if (parentItem && itemIdMapping[parentItem.id]) {
                            newParentId = itemIdMapping[parentItem.id];
                          }
                        }
                        
                        const recipeItemData: Partial<RecipeItem> = {
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_id: item.unit_id, // Keep original unit_id from old item
                          item_type: item.item_type || 'RAW_MATERIAL', // Default to RAW_MATERIAL if missing
                          is_optional: item.is_optional || false,
                          parent_item_id: newParentId, // Use mapped parent ID
                          qty: item.qty || 0,
                          qty_per_kg: item.qty_per_kg || 0,
                          unit_cost_per_kg: item.unit_cost_per_kg || 0,
                          cost_per_qty: item.cost_per_qty || 0,
                          note: item.note || null,
                        };
                        
                        await fetch("/api/recipe-items", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(recipeItemData),
                        });
                      }
                    }
                  }
                } catch (error) {
                  console.error('Error migrating recipe items for category change:', error);
                }
                
                // Update local state
                setRecipes((prev) =>
                  prev.map((r) =>
                    r.id === editingRecipe.id
                      ? { ...r, archived: true }
                      : r.id === newRecipe.id
                      ? {
                          ...r,
                          id: newRecipe.id,
                          menu_id: newMenu.id,
                          menu_name: currentProduct.name,
                          name: `Resep ${currentProduct.name || ""}`,
                          selling_price,
                          modal_plus_head,
                          menu_category_id: editCategoryId || null,
                          category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                        }
                      : r
                  )
                );
                
                // Update menuList in local state
                setMenuList((prev) =>
                  prev.map((m) =>
                    m.id === editingRecipe.menu_id
                      ? { ...m, archived: true }
                      : m.id === newMenu.id
                      ? {
                          ...m,
                          id: newMenu.id,
                          menu_category_id: editCategoryId || null,
                          category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                        }
                      : m
                  )
                );
                
                // Update selected state to point to the new recipe
                setSelected((prev) => {
                  const newSelected = prev?.id === editingRecipe.id 
                    ? {
                        ...prev,
                        id: newRecipe.id,
                        menu_id: newMenu.id,
                        menu_name: currentProduct.name,
                        name: `Resep ${currentProduct.name || ""}`,
                        selling_price,
                        modal_plus_head,
                        menu_category_id: editCategoryId || null,
                        category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                      }
                    : prev;
                  // console.log('Selected recipe updated to:', newSelected?.id);
                  return newSelected;
                });
                
                // Update editingRecipe to point to new recipe
                setEditingRecipe(prev => prev ? {
                  ...prev,
                  id: newRecipe.id,
                  menu_id: newMenu.id,
                  menu_name: currentProduct.name,
                  menu_category_id: editCategoryId || null,
                  category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                } : null);
                
                // Update editMenuId to point to new menu
                setEditMenuId(newMenu.id);
                
                // Immediately fetch recipe items for the new selected recipe
                fetchRecipeItems(newRecipe.id);
              }
            }
          }
        } else {
          // Normal update (no category change)
          // Ensure recipe name follows 'Resep {ProductName}' format
          const selectedProduct = editMenuId ? menuList.find(m => m.id === editMenuId) : null;
          const expectedName = selectedProduct ? `Resep ${selectedProduct.name || ""}` : editingRecipe.name;
          
          // IMPORTANT: Only call API if NOT a category change scenario
          // If we reach here, it means category change was not detected, so safe to proceed
          const body = {
            id: editingRecipe.id,
            menu_id: editMenuId || null,
            name: expectedName, // Always use correct format
            total_cost: editingRecipe.total_cost,
            selling_price,
            head_cost: editingRecipe.head_cost,
            modal_plus_head,
            hpp_percent,
            menu_category_id: editCategoryId || null,
          };
          
          const res = await fetch("/api/recipe", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          
          const json = await res.json();
          if (!res.ok) throw new Error(json?.error || "Gagal mengubah resep");

          const selectedMenu = editMenuId ? menuList.find((m) => m.id === editMenuId) : null;

          // Update list di client
          setRecipes((prev) =>
            prev.map((r) =>
              r.id === editingRecipe.id
                ? {
                    ...r,
                    menu_id: editMenuId || null,
                    menu_name: selectedMenu?.name ?? r.menu_name,
                    name: expectedName, // Update with correct format
                    selling_price,
                    hpp_percent: editingRecipe.hpp_percent,
                    category_name:
                      editCategoryId && menuCategories.find((c) => c.id === editCategoryId)?.name
                  }
                : r
            )
          );
        }
      }

      // Clear original data and exit edit mode
      setOriginalRecipeData(null);
      cancelEditRecipe();
      
      // Refresh all data to reflect changes immediately
      await Promise.all([
        loadDropdownData(), // Refresh menu, categories, units, items
        fetchRecipes(),     // Refresh recipes list
      ]);
      
      // If we have a selected recipe, refresh its items too
      if (selected?.id) {
        await fetchRecipeItems(selected.id);
      }
      
      // Success feedback
      showFeedback('success', 'Resep berhasil diperbarui');
      
    } catch (e: any) {
      console.error("Error saving recipe:", e);
      showFeedback('error', e?.message || "Gagal menyimpan resep. Silakan coba lagi.");
    } finally {
      setIsSavingRecipe(false);
    }
  };

  const fetchRecipeItems = async (recipe_id: string) => {
    try {
      setItemsLoading(true);
      const apiUrl = `/api/recipe-items?recipe_id=${encodeURIComponent(recipe_id)}&source=recipe_page&include_archived=true`;
      const res = await fetch(apiUrl);
      const json = await res.json();
      
      if (!res.ok) {
        console.error('API Error:', json);
        throw new Error(json?.error || "Gagal memuat bahan resep");
      }
      
      const itemsData = Array.isArray(json) ? json : [];
      // Filter out archived items for UI
      const activeItems = itemsData.filter(item => !item.archived);
      setItems(activeItems);
    } catch (e) {
      console.error('Error fetching recipe items:', e);
      setItems([]);
    } finally {
      setItemsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipes();
  }, []);

  useEffect(() => {
    if (detailOpen && selected?.id) {
      fetchRecipeItems(selected.id);
    }
  }, [detailOpen, selected?.id]);

  // Form validation function
  const isFormValid = () => {
    // Required fields
    if (!newItem.item_id || !newItem.unit_id || !newItem.item_type) {
      return false;
    }
    
    // If optional, parent_item_id is required
    if (newItem.is_optional && !newItem.parent_item_id) {
      return false;
    }
    
    // Numeric fields
    if (!newItem.qty || !newItem.qty_per_kg || !newItem.unit_cost_per_kg || !newItem.cost_per_qty) {
      return false;
    }
    
    // For edit mode, check if there are actual changes
    if (editingItemId && !hasEditChanges) {
      return false;
    }
    
    return true;
  };

  // Reset form function
  const resetForm = () => {
    setNewItem({
      item_id: "", 
      unit_id: "", 
      item_type: 'RAW_MATERIAL',
      is_optional: false,
      parent_item_id: "",
      qty: "", 
      qty_per_kg: "", 
      unit_cost_per_kg: "", 
      cost_per_qty: "",
      note: ""
    });
    setEditingItemId(null);
    setOriginalEditItem(null);
    setItemSearchQuery("");
    setShowItemDropdown(false);
  };

  // Show feedback message
  const showFeedback = (status: 'success' | 'error', message: string) => {
    setSubmitStatus(status);
    setSubmitMessage(message);
    setTimeout(() => {
      setSubmitStatus('idle');
      setSubmitMessage('');
    }, 2000);
  };
  const loadDropdownData = async () => {
    try {
      const [bahanRes, unitRes, categoryRes, productRes] = await Promise.all([
        fetch(`/api/items`),
        fetch(`/api/unit`),
        fetch(`/api/menu-category`),
        fetch(`/api/menu`), // This should return menu with menu_category relation
      ]);
      const bahanJson = await bahanRes.json().catch(() => []);
      const unitJson = await unitRes.json().catch(() => []);
      const categoryJson = await categoryRes.json().catch(() => []);
      const productJson = await productRes.json().catch(() => []);

      // /api/items mengembalikan array item data, map ke tipe Bahan yang dipakai dropdown
      const bahanData = Array.isArray(bahanJson)
        ? bahanJson.map((b: any) => ({
            id: b.id,
            nama_bahan: b.name ?? "",
            unit_id: b.unit_id || null,
            stn: b.unit_name || null,
            sku: b.sku || null,
            item_category_id: b.item_category_id || null,
          }))
        : [];

      setBahanList(bahanData);
      setUnitList(Array.isArray(unitJson) ? unitJson : []);
      setMenuCategories(Array.isArray(categoryJson) ? categoryJson : []);
      
      // Handle different API response formats for menu with menu_category relation
      let productsData = [];
      if (Array.isArray(productJson)) {
        // Map API response to correct format - API returns menu_category_id, we need category_id
        productsData = productJson.map((p: any) => ({
          id: p.id,
          name: p.name || "",
          selling_price: null, // Menu doesn't have selling_price, recipe does
          modal_plus_head: null, // Menu doesn't have modal_plus_head, recipe does
          category_id: p.menu_category_id || null, // Map menu_category_id to category_id
          category_name: p.category_name || null,
          unit_id: p.unit_id || null,
          description: p.description || null,
          image: p.image || null,
        }));
      } else if (productJson?.data && Array.isArray(productJson.data)) {
        productsData = productJson.data;
      } else if (productJson?.menus && Array.isArray(productJson.menus)) {
        productsData = productJson.menus.map((p: any) => ({
          id: p.id,
          name: p.name || "", // Use menu.name from API
          selling_price: null, // Menu doesn't have selling_price, recipe does
          modal_plus_head: null, // Menu doesn't have modal_plus_head, recipe does
          category_id: p.menu_category_id || null, // Use menu.menu_category_id
          category_name: p.category_name || null, // Use joined category_name
          unit_id: p.unit_id || null, // Include unit_id from menu
          description: p.description || null, // Include description from menu
          image: p.image || null, // Include image from menu
        }));
      }
      
      setMenuList(productsData);
    } catch {}
  };

  useEffect(() => {
    // load dropdown data
    loadDropdownData();

    // Fetch item categories and recipe item category settings
    fetchItemCategories();
  }, []);

  // Update menuList when recipes change (for fallback)
  useEffect(() => {
    if (menuList.length === 0 && recipes.length > 0) {
      const productsData = recipes.map((r: any) => ({
        id: r.menu_id,
        name: r.name,
        selling_price: r.selling_price || null,
        modal_plus_head: r.total_cost || null,
        category_id: null,
        category_name: null,
      }));
      
      setMenuList(
        productsData.map((p: any) => ({
          id: p.id,
          name: p.product_name ?? p.name ?? "",
          selling_price: p.selling_price || null,
          modal_plus_head: p.modal_plus_head || null,
          category_id: p.category_id || null,
          category_name: p.category_name || null,
        }))
      );
    }
  }, [recipes, menuList.length]);

  const createRecipe = async () => {
    // Prevent spam clicks
    if (isCreatingRecipe) return;
    
    // Validasi semua field harus terisi
    if (!newMenuId || !newRecipeName || !newSellingPrice || !newModalPlusHead || 
        !newHppPercent || !newTotalCost || !newHeadCost || !newCategoryId) {
      showFeedback('error', 'Mohon lengkapi semua field yang diperlukan');
      return;
    }

    // Ensure recipe name follows 'Resep {ProductName}' format
    const selectedProduct = menuList.find(m => m.id === newMenuId);
    const expectedName = `Resep ${selectedProduct?.name || ""}`;
    if (newRecipeName.trim() !== expectedName) {
      showFeedback('error', `Nama resep harus mengikuti format: ${expectedName}`);
      return;
    }

    // Cek apakah produk sudah memiliki recipe dengan data lengkap
    const existingRecipe = recipes.find((r) => r.menu_id === newMenuId);
    if (existingRecipe) {
      // Cek apakah kolom-kolom penting sudah terisi
      const hasCompleteData = 
        existingRecipe.name !== null && 
        existingRecipe.name !== undefined && 
        existingRecipe.name.trim() !== '' &&
        existingRecipe.total_cost !== null && 
        existingRecipe.total_cost !== undefined && 
        existingRecipe.head_cost !== null && 
        existingRecipe.head_cost !== undefined && 
        existingRecipe.hpp_percent !== null && 
        existingRecipe.hpp_percent !== undefined;
      
      if (hasCompleteData) {
        showFeedback('error', 'Produk ini sudah memiliki recipe lengkap');
        return;
      }
      // Jika ada recipe tapi data kosong, lanjutkan update
    }

    // Prevent spam clicks and show loading
    setIsCreatingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menambahkan resep...');

    const menu_id = newMenuId;
    const name = newRecipeName.trim();
    const selling_price = Number(newSellingPrice) || null;
    const modal_plus_head = Number(newModalPlusHead) || null;
    const hpp_percent = Number(newHppPercent) || null;
    const total_cost = Number(newTotalCost) || null;
    const head_cost = Number(newHeadCost) || null;
    const category_id = newCategoryId || null;

    try {
      const res = await fetch("/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          menu_id, 
          name, 
          selling_price, 
          modal_plus_head,
          hpp_percent,
          total_cost,
          head_cost,
          category_id 
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal membuat resep");
      
      // Reset all form fields
      setNewMenuId("");
      setNewRecipeName("");
      setNewSellingPrice("");
      setNewModalPlusHead("");
      setNewHppPercent("");
      setNewTotalCost("");
      setNewHeadCost("");
      setNewCategoryId("");
      
      await fetchRecipes();
      setSelected(json);
      
      // Success feedback
      showFeedback('success', 'Resep berhasil ditambahkan');
      
    } catch (e: any) {
      console.error("Error creating recipe:", e);
      showFeedback('error', e?.message || "Gagal membuat resep. Silakan coba lagi.");
    } finally {
      setIsCreatingRecipe(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || isDeletingRecipe) return;
    const id = pendingDelete.id;
    
    // Prevent spam clicks
    setIsDeletingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menghapus resep...');
    
    try {
      // STEP 1: Create new recipe for the same product with selling_price and modal_plus_head from deleted recipe
      if (pendingDelete.menu_id && pendingDelete.selling_price && pendingDelete.modal_plus_head) {
        console.log('Creating new recipe for product after delete:', pendingDelete.menu_id);
        const newRecipeResponse = await fetch("/api/recipe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            menu_id: pendingDelete.menu_id,
            name: `Resep ${menuList.find(m => m.id === pendingDelete.menu_id)?.name || ""}`,
            selling_price: pendingDelete.selling_price,
            modal_plus_head: pendingDelete.modal_plus_head,
            // Other fields set to null/empty
            total_cost: null,
            head_cost: null,
            hpp_percent: null,
          }),
        });
        
        if (newRecipeResponse.ok) {
          console.log('Successfully created new recipe for product after delete');
        } else {
          console.error('Failed to create new recipe for product after delete');
        }
      }
      
      // STEP 2: Soft delete the original recipe
      const deleteResponse = await fetch("/api/recipe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      
      if (!deleteResponse.ok) {
        const errorData = await deleteResponse.json();
        throw new Error(errorData?.error || "Gagal menghapus resep");
      }
      
      // Update local state
      setRecipes((prev) => prev.filter((r) => r.id !== id));
      setItems([]);
      setSelected((prev) => (prev?.id === id ? null : prev));
      if (!selected || selected.id === id) {
        // reload list to get latest totals/order
        fetchRecipes();
        // Also reload menuList to update available products
        loadDropdownData();
      }
      
      // Success feedback
      showFeedback('success', 'Resep berhasil dihapus');
      
    } catch (e: any) {
      showFeedback('error', e?.message || "Gagal menghapus resep");
    } finally {
      setIsDeletingRecipe(false);
      setPendingDelete(null);
    }
  };

  const addItem = async () => {
    if (!selected?.id) return;
    
    // Validate form
    if (!isFormValid()) {
      const errorMessage = editingItemId && !hasEditChanges 
        ? 'Tidak ada perubahan data untuk disimpan'
        : 'Mohon lengkapi semua field yang required';
      showFeedback('error', errorMessage);
      return;
    }
    
    // Prevent spam clicks
    if (isSubmitting) return;
    
    setIsSubmitting(true);
    setSubmitStatus('loading');
    setSubmitMessage('Memproses...');
    
    try {
      const payload = {
        recipe_id: selected.id,
        item_id: newItem.item_id,
        unit_id: newItem.unit_id,
        item_type: newItem.item_type,
        is_optional: newItem.is_optional,
        parent_item_id: newItem.parent_item_id || null,
        qty: newItem.qty ? Number(newItem.qty) : null,
        qty_per_kg: newItem.qty_per_kg ? Number(newItem.qty_per_kg) : null,
        unit_cost_per_kg: newItem.unit_cost_per_kg ? Number(newItem.unit_cost_per_kg) : null,
        cost_per_qty: newItem.cost_per_qty ? Number(newItem.cost_per_qty) : null,
        note: newItem.note || null,
      } as any;

      const method = editingItemId ? "PUT" : "POST";
      const body = editingItemId ? { ...payload, id: editingItemId } : payload;

      const res = await fetch("/api/recipe-items", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal menambah bahan");
      
      // Success feedback
      const message = editingItemId ? "Bahan berhasil diperbarui" : "Bahan berhasil ditambahkan";
      showFeedback('success', message);
      
      // Reset form and refresh
      resetForm();
      fetchRecipeItems(selected.id);
    } catch (e: any) {
      showFeedback('error', e?.message || "Terjadi kesalahan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteItem = async (id: string) => {
    // Check if item is currently being edited
    if (editingItemId === id) {
      const confirmMessage = "Item ini sedang diedit. Apakah Anda yakin ingin menghapusnya? Perubahan yang belum disimpan akan hilang.";
      if (!confirm(confirmMessage)) {
        return;
      }
    }
    
    // Check if deleting a default item with optional children
    const itemToDelete = items.find(item => item.id === id);
    if (itemToDelete && !itemToDelete.is_optional) {
      const optionalChildren = items.filter(item => 
        item.parent_item_id === id && 
        item.is_optional && 
        !item.archived
      );
      
      if (optionalChildren.length > 0) {
        const confirmMessage = `Item "${itemToDelete.item_name}" memiliki ${optionalChildren.length} item optional terkait. Menghapus item ini juga akan menghapus semua item optional terkait. Apakah Anda yakin?`;
        if (!confirm(confirmMessage)) {
          return;
        }
      }
    }
    
    // Store the item ID for retry functionality
    setPendingDeleteItemId(id);
    
    // Execute delete
    executeDeleteItem(id);
  };

  const executeDeleteItem = async (id: string) => {
    // Show loading overlay
    setSubmitStatus('loading');
    setSubmitMessage('Menghapus Item Recipe...');
    
    try {
      // Find the item being deleted to check if it has optional children
      const itemToDelete = items.find(item => item.id === id);
      
      // If deleting a default item, also soft delete all its optional children
      if (itemToDelete && !itemToDelete.is_optional) {
        const optionalChildren = items.filter(item => 
          item.parent_item_id === id && 
          item.is_optional && 
          !item.archived
        );
        
        // Soft delete all optional children (set archived = true only)
        for (const child of optionalChildren) {
          await fetch("/api/recipe-items", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              id: child.id, 
              archived: true 
            }),
          });
        }
        
        // Update message to reflect cascade delete
        if (optionalChildren.length > 0) {
          setSubmitMessage(`Menghapus Item Recipe dan ${optionalChildren.length} item optional terkait...`);
        }
      }
      
      // Soft delete the main item (set archived = true only)
      const res = await fetch("/api/recipe-items", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          id: id, 
          archived: true 
        }),
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData?.error || "Gagal menghapus data");
      }
      
      // Success feedback
      const deletedItem = items.find(item => item.id === id);
      const childCount = deletedItem && !deletedItem.is_optional 
        ? items.filter(item => item.parent_item_id === id && item.is_optional && !item.archived).length 
        : 0;
      
      if (childCount > 0) {
        showFeedback('success', `Berhasil menghapus ${deletedItem?.item_name} dan ${childCount} item optional terkait`);
      } else {
        showFeedback('success', 'Berhasil menghapus data');
      }
      
      // If deleted item was being edited, reset form
      if (editingItemId === id) {
        resetForm();
      }
      
      // Clear pending delete
      setPendingDeleteItemId(null);
      
      // Refresh items list
      if (selected?.id) fetchRecipeItems(selected.id);
      
    } catch (e: any) {
      showFeedback('error', e?.message || "Gagal Menghapus data");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Manajemen Resep</h2>
      </div>

      {/* Form Input Data Recipe */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-md">Tambah Resep Baru</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Pilih Produk */}
          <div>
            <label className="block text-sm font-medium mb-1">Pilih Produk</label>
            <select
              className="w-full border rounded px-3 h-10 text-sm"
              value={newMenuId}
              onChange={(e) => handleProductSelect(e.target.value)}
              disabled={loading}
            >
              <option value="">{getPlaceholderText()}</option>
              {getAvailableProducts().map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </div>

          {/* 2. Nama Recipe */}
          <div>
            <label className="block text-sm font-medium mb-1">Nama Recipe</label>
            <input
              type="text"
              value={newRecipeName}
              onChange={(e) => setNewRecipeName(e.target.value)}
              className="w-full border rounded px-3 h-10 text-sm"
              placeholder="Masukkan nama recipe"
            />
          </div>

          {/* 3. Harga Jual */}
          <div>
            <label className="block text-sm font-medium mb-1">Harga Jual</label>
            <input
              type="text"
              value={newSellingPrice ? formatCurrency(Number(newSellingPrice)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewSellingPrice(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newSellingPrice && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              placeholder={newMenuId ? "Masukkan harga jual" : "Rp. 0"}
            />
            {!newSellingPrice && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newSellingPrice')}</div>
            )}
          </div>

          {/* 4. Harga Modal */}
          <div>
            <label className="block text-sm font-medium mb-1">Harga Modal</label>
            <input
              type="text"
              value={newModalPlusHead ? formatCurrency(Number(newModalPlusHead)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewModalPlusHead(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newModalPlusHead && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              placeholder={newMenuId ? "Masukkan harga modal" : "Rp. 0"}
            />
            {!newModalPlusHead && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newModalPlusHead')}</div>
            )}
          </div>

          {/* 5. HPP % */}
          <div>
            <label className="block text-sm font-medium mb-1">HPP %</label>
            <input
              type="text"
              value={newHppPercent}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                setNewHppPercent(cleanValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newHppPercent && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              placeholder={newMenuId ? "Masukkan HPP %" : "0"}
            />
            {!newHppPercent && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newHppPercent')}</div>
            )}
          </div>

          {/* 6. Total Harga */}
          <div>
            <label className="block text-sm font-medium mb-1">Total Harga</label>
            <input
              type="text"
              value={newTotalCost ? formatCurrency(Number(newTotalCost)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewTotalCost(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newTotalCost && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              placeholder={newMenuId ? "Masukkan total harga" : "Rp. 0"}
            />
            {!newTotalCost && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newTotalCost')}</div>
            )}
          </div>

          {/* 7. Head Harga */}
          <div>
            <label className="block text-sm font-medium mb-1">Head Harga</label>
            <input
              type="text"
              value={newHeadCost ? formatCurrency(Number(newHeadCost)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewHeadCost(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newHeadCost && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              placeholder={newMenuId ? "Masukkan head harga" : "Rp. 0"}
            />
            {!newHeadCost && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newHeadCost')}</div>
            )}
          </div>

          {/* 8. Kategori */}
          <div>
            <label className="block text-sm font-medium mb-1">Kategori</label>
            <select
              className={`w-full border rounded px-3 h-10 text-sm ${
                !newCategoryId && newMenuId ? 'border-red-300 focus:border-red-500' : ''
              }`}
              value={newCategoryId}
              onChange={(e) => setNewCategoryId(e.target.value)}
            >
              <option value="">{newMenuId ? "Pilih kategori" : ""}</option>
              {menuCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {!newCategoryId && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newCategoryId')}</div>
            )}
          </div>
        </div>
        
        {/* Validation Message */}
        {newMenuId && !isNewRecipeFormValid && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="text-sm text-yellow-800">
              <div className="font-medium mb-1">Mohon lengkapi semua field yang diperlukan:</div>
              <ul className="list-disc list-inside text-xs space-y-1">
                {!newRecipeName && <li>Nama recipe</li>}
                {!newSellingPrice && <li>Harga jual</li>}
                {!newModalPlusHead && <li>Harga modal</li>}
                {!newHppPercent && <li>HPP %</li>}
                {!newTotalCost && <li>Total harga</li>}
                {!newHeadCost && <li>Head harga</li>}
                {!newCategoryId && <li>Kategori</li>}
              </ul>
            </div>
          </div>
        )}
        
        <div className="mt-4 flex justify-end">
          <button 
            onClick={createRecipe} 
            className={`px-6 h-10 rounded font-medium transition-colors ${
              !isNewRecipeFormValid || isCreatingRecipe
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed' 
                : 'bg-[#1283e3] text-white hover:bg-blue-600'
            }`}
            disabled={!isNewRecipeFormValid || isCreatingRecipe}
          >
            {isCreatingRecipe ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                </svg>
                Menambahkan...
              </span>
            ) : (
              'Tambah Resep'
            )}
          </button>
        </div>
      </div>

      {/* Tabel Daftar */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Daftar Resep</div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Cari Recipe..."
              className="text-gray-500 font-semibold border border-[#848c95] rounded px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto border border-[#e6eef7] rounded-lg">
          <div className="min-w-[1200px]">
            <table className="w-full text-sm">
              <thead className="bg-[#4973c6] sticky top-0 z-10">
                <tr>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[4%] min-w-[60px]">No</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Produk</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Nama Recipe</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Harga Jual</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[8%] min-w-[100px]">Modal</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Total Harga</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Head Harga</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[8%] min-w-[100px]">HPP %</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Kategori</th>
                  <th className="text-center text-white font-semibold p-3 w-[14%] min-w-[180px]">Aksi</th>
                </tr>
              </thead>
            <tbody>
              {filteredRecipes.map((r, index) => (
                <tr
                  key={r.id}
                  className={`border-t ${selected?.id === r.id ? "bg-[#eef5ff]" : ""} cursor-pointer`}
                  onClick={() => setSelected(r)}
                >
                  <td className="p-3 text-center font-semibold border-r border-[#e6eef7]">
                    {index + 1}.
                  </td>
                  <td className="p-3 border-r border-[#e6eef7]">
                    {editingRecipe?.id === r.id ? (
                      <select
                        className="border rounded px-2 h-8 w-full text-sm"
                        value={editMenuId}
                        onChange={(e) => handleEditProductSelect(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <option value="">Pilih produk</option>
                        {getAvailableProducts(editingRecipe?.id).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                      </select>
                    ) : (
                      r.menu_id ? (r.menu_name ?? r.name ?? "-") : "-"
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7]">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="border rounded px-2 h-8 w-full text-sm"
                        value={editingRecipe.name || ''}
                        onChange={(e) => {
                          setEditingRecipe({...editingRecipe, name: e.target.value});
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Nama recipe"
                      />
                    ) : (
                      r.name || "-"
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="border rounded px-2 h-8 text-sm w-full"
                        value={editSellingPrice ? formatCurrency(Number(editSellingPrice)) : "Rp. 0"}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers, dots, and comma
                          const cleanValue = value.replace(/[^0-9.,]/g, '');
                          // Remove "Rp. " and dots for storage, then convert to number
                          const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                          setEditSellingPrice(numericValue);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Rp. 0"
                      />
                    ) : (
                      formatCurrency(r.selling_price)
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="w-full border rounded px-2 h-8 text-sm"
                        value={editModalPlusHead ? formatCurrency(Number(editModalPlusHead)) : "Rp. 0"}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers, dots, and comma
                          const cleanValue = value.replace(/[^0-9.,]/g, '');
                          // Remove "Rp. " and dots for storage, then convert to number
                          const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                          setEditModalPlusHead(numericValue);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Rp. 0"
                      />
                    ) : (
                      formatCurrency(r.modal_plus_head)
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="w-full border rounded px-2 h-8 text-sm"
                        value={editingRecipe.total_cost ? formatCurrency(editingRecipe.total_cost) : "Rp. 0"}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers, dots, and comma
                          const cleanValue = value.replace(/[^0-9.,]/g, '');
                          // Remove "Rp. " and dots for storage, then convert to number
                          const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                          setEditingRecipe({...editingRecipe, total_cost: Number(numericValue) || null});
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Rp. 0"
                      />
                    ) : (
                      formatCurrency(r.total_cost)
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="w-24 border rounded px-2 h-8 text-sm"
                        value={editingRecipe.head_cost ? formatCurrency(editingRecipe.head_cost) : "Rp. 0"}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers, dots, and comma
                          const cleanValue = value.replace(/[^0-9.,]/g, '');
                          // Remove "Rp. " and dots for storage, then convert to number
                          const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                          setEditingRecipe({...editingRecipe, head_cost: Number(numericValue) || null});
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Rp. 0"
                      />
                    ) : (
                      formatCurrency(r.head_cost)
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <input
                        type="text"
                        className="w-full border rounded px-2 h-8 text-sm"
                        value={editHppPercent || ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers, dots, and comma
                          const cleanValue = value.replace(/[^0-9.,]/g, '');
                          setEditHppPercent(cleanValue);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="0"
                      />
                    ) : (
                      r.hpp_percent ? Number(r.hpp_percent).toFixed(2) : "0.00"
                    )}
                  </td>
                  <td className="p-3 border-r border-[#e6eef7] text-center">
                    {editingRecipe?.id === r.id ? (
                      <select
                        className="border rounded px-2 h-8 text-sm  w-full"
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <option value="">Pilih kategori</option>
                        {menuCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      r.category_name ?? "-"
                    )}
                  </td>
                  <td className="p-2 space-x-2 text-center gap-1.5">
                    {editingRecipe?.id === r.id ? (
                      <>
                        <button
                          className={`font-semibold cursor-pointer ${
                            !hasRecipeEditChanges || isSavingRecipe
                              ? 'text-gray-400 cursor-not-allowed'
                              : 'text-[#1283e3] underline'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            saveEditRecipe();
                          }}
                          disabled={!hasRecipeEditChanges || isSavingRecipe}
                        >
                          {isSavingRecipe ? (
                            <span className="flex items-center gap-1">
                              <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                              </svg>
                              Menyimpan...
                            </span>
                          ) : (
                            'Simpan'
                          )}
                        </button>
                        <button
                          className="text-[#6b7280] underline font-semibold cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            cancelEditRecipe();
                          }}
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="text-[#1283e3] underline font-semibold cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditRecipe(r);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="text-[#1283e3] underline font-semibold cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(r);
                            setDetailOpen(true);
                          }}
                        >
                          Detail
                        </button>
                        <button
                          className="text-red-600 underline font-semibold cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDelete(r);
                          }}
                        >
                          Hapus
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {recipes.length === 0 && (
                <tr>
                  <td className="p-3 text-center text-[#7b8595]" colSpan={10}>Belum ada Data Recipe</td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {/* Recipe Item Category Settings */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="font-semibold text-md">Pengaturan Kategori Bahan</div>
            <div className="text-xs text-[#7b8595]">Pilih kategori bahan yang diizinkan untuk digunakan dalam recipe</div>
          </div>
        </div>
        
        <div className="space-y-3">
          {itemCategories.map((category) => (
            <div key={category.id} className="flex items-center justify-between p-3 border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc]">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id={`category-${category.id}`}
                  checked={recipeItemCategorySettings[category.id] || false}
                  onChange={(e) => {
                    setRecipeItemCategorySettings(prev => ({
                      ...prev,
                      [category.id]: e.target.checked
                    }));
                  }}
                  className="w-4 h-4 text-[#1283e3] border-gray-300 rounded focus:ring-[#1283e3]"
                />
                <label htmlFor={`category-${category.id}`} className="text-sm font-medium text-[#1d2430] cursor-pointer">
                  {category.name}
                </label>
              </div>
              <div className="text-xs text-[#7a8190]">
                {recipeItemCategorySettings[category.id] ? "Diizinkan" : "Tidak Diizinkan"}
              </div>
            </div>
          ))}
          
          {itemCategories.length === 0 && (
            <div className="text-center py-8 text-[#7a8190]">
              <div>Belum ada kategori bahan tersedia</div>
              <div className="text-xs mt-1">Tambah kategori bahan terlebih dahulu</div>
            </div>
          )}
        </div>
        
        {itemCategories.length > 0 && (
          <div className="mt-4 flex flex-col items-end gap-2">
            {hasCategoryChanges && (
              <div className="text-xs text-[#f59e0b] font-medium">
                Simpan Perubahan Anda dengan Klik Tombol ini!
              </div>
            )}
            <button 
              onClick={saveRecipeItemCategorySettings}
              disabled={!hasCategoryChanges || isSavingCategories}
              className={`px-6 h-10 rounded font-medium transition-colors ${
                !hasCategoryChanges || isSavingCategories
                  ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  : 'bg-[#1283e3] text-white hover:bg-[#0f6bb8]'
              }`}
            >
              {isSavingCategories ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                  </svg>
                  Menyimpan...
                </span>
              ) : (
                'Simpan Pengaturan'
              )}
            </button>
          </div>
        )}
      </div>

      {/* Setting Detail Recipe Modal */}
      {detailOpen && selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl w-full max-w-7xl max-h-[90vh] flex flex-col">
            {/* Fixed Header */}
            <div className="p-4 sm:p-6 border-b border-gray-200 shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-lg sm:text-xl">Bahan Recipe: {selected.name}</div>
                  <div className="text-xs text-[#7b8595] mt-1">Disini Anda dapat membuat detail bahan apa saja yg di butuhkan pada recipe produk yg anda lihat ini</div>
                </div>
                <button
                  className="text-[#6b7280] hover:text-[#111827] text-xl leading-none p-1"
                  onClick={() => {
                    resetForm();
                    setDetailOpen(false);
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            {/* Scrollable Content - Form and Table */}
            <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
              {/* Form Section */}
              <div className="w-full lg:w-2/5 xl:w-1/3 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-gray-200 overflow-y-auto">
                <div className="space-y-4">
                  <div className="text-sm font-semibold text-gray-700 mb-3 pb-2 border-b border-gray-200">
                    {editingItemId ? 'Edit Bahan' : 'Tambah Bahan Baru'}
                  </div>
                  
                  {/* First Row - 3 inputs */}
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Bahan Baku</label>
                      <div className="relative">
                        <input
                          ref={inputRef}
                          type="text"
                          className={`border rounded px-3 py-2 w-full text-sm ${
                            allCategoriesDisabled ? 'bg-gray-100 cursor-not-allowed' : ''
                          }`}
                          value={itemSearchQuery}
                          onChange={(e) => {
                            if (!allCategoriesDisabled) {
                              setItemSearchQuery(e.target.value);
                              setShowItemDropdown(true);
                              setTimeout(updateDropdownPosition, 0);
                            }
                          }}
                          onFocus={() => {
                            if (!allCategoriesDisabled) {
                              setShowItemDropdown(true);
                              setTimeout(updateDropdownPosition, 0);
                            }
                          }}
                          disabled={allCategoriesDisabled}
                          placeholder={allCategoriesDisabled ? "Pilih Kategori Item di Pengaturan" : "Cari bahan baku..."}
                        />
                        
                        {/* Menu Dropdown Item */}
                        {showItemDropdown && (
                          <div 
                            data-dropdown="items"
                            className="absolute bg-white border border-gray-300 rounded-md shadow-lg z-50 mt-1"
                            style={{
                              top: '100%',
                              left: '0',
                              right: '0',
                              minWidth: '200px',
                              maxHeight: '250px'
                            }}
                          >
                            <div className="overflow-y-auto max-h-[200px]">
                              {availableItems.length === 0 ? (
                                <div className="px-3 py-2 text-sm text-gray-500">
                                  {allCategoriesDisabled 
                                    ? "Pilih Kategori Item di Pengaturan"
                                    : itemSearchQuery 
                                      ? "Tidak ada bahan yang tersedia" 
                                      : "Semua bahan sudah digunakan"
                                  }
                                </div>
                              ) : (
                                availableItems.map((bahan) => (
                                  <div
                                    key={bahan.id}
                                    className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 flex justify-between border-b border-gray-100 last:border-b-0"
                                    onClick={() => handleItemSelect(bahan)}
                                  >
                                    <div>
                                      <div className="font-medium">{bahan.nama_bahan}</div>
                                      {bahan.sku && (
                                        <div className="text-xs text-gray-500">SKU: {bahan.sku}</div>
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-400">
                                      {bahan.stn || "-"}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Second Row - 2 inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Tipe Item</label>
                      <select
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.item_type}
                        onChange={(e) => setNewItem((s) => ({ ...s, item_type: e.target.value as 'RAW_MATERIAL' | 'PACKAGING' }))}
                      >
                        <option value="RAW_MATERIAL">Bahan Baku</option>
                        <option value="PACKAGING">
                          Kemasan {hasDefaultPackaging ? '(Maks Default 1)' : ''}
                        </option>
                      </select>
                      {hasDefaultPackaging && (
                        <div className="text-xs text-gray-500 mt-1">
                          Kemasan default sudah ada. Item baru akan otomatis menjadi Optional.
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Satuan</label>
                      <select
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.unit_id}
                        onChange={(e) => setNewItem((s) => ({ ...s, unit_id: e.target.value }))}
                      >
                        <option value="">Pilih satuan</option>
                        {unitList.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Third Row - 2 inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Tipe</label>
                      <select
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.is_optional ? 'optional' : 'default'}
                        onChange={(e) => setNewItem((s) => ({ 
                          ...s, 
                          is_optional: e.target.value === 'optional',
                          parent_item_id: e.target.value === 'optional' ? s.parent_item_id : ""
                        }))}
                        disabled={editingItemId && !newItem.is_optional && items.some(item => 
                          item.parent_item_id === editingItemId && item.is_optional
                        )}
                      >
                        {/* Show Default option unless it's packaging type and default packaging already exists */}
                        {!(newItem.item_type === 'PACKAGING' && hasDefaultPackaging) && (
                          <option value="default">Default</option>
                        )}
                        {/* Show optional option based on item type and existing defaults */}
                        {(newItem.item_type === 'RAW_MATERIAL' && hasDefaultRawMaterial) || 
                         (newItem.item_type === 'PACKAGING' && hasDefaultPackaging) ? (
                          <option value="optional">Optional</option>
                        ) : null}
                      </select>
                      {editingItemId && !newItem.is_optional && items.some(item => 
                        item.parent_item_id === editingItemId && item.is_optional
                      ) && (
                        <p className="text-xs text-red-500 mt-1">
                          Tidak bisa diubah Lagi!
                        </p>
                      )}
                      {/* Show message for raw material without defaults */}
                      {newItem.item_type === 'RAW_MATERIAL' && !hasDefaultRawMaterial && (
                        <div className="text-xs text-gray-500 mt-1">
                          Tambahkan bahan baku default terlebih dahulu sebelum bisa menambahkan optional.
                        </div>
                      )}
                      {/* Show message for packaging without defaults */}
                      {newItem.item_type === 'PACKAGING' && !hasDefaultPackaging && (
                        <div className="text-xs text-gray-500 mt-1">
                          Tambahkan kemasan default terlebih dahulu sebelum bisa menambahkan optional.
                        </div>
                      )}
                      {/* Show message for packaging with existing default */}
                      {newItem.item_type === 'PACKAGING' && hasDefaultPackaging && (
                        <div className="text-xs text-gray-500 mt-1">
                          Kemasan default sudah ada. Hanya bisa menambahkan optional.
                        </div>
                      )}
                    </div>
                    {newItem.is_optional && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Pilih Item Utama</label>
                        <select
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.parent_item_id}
                          onChange={(e) => setNewItem((s) => ({ ...s, parent_item_id: e.target.value }))}
                        >
                          <option value="">Pilih item utama</option>
                          {items
                            .filter(item => 
                              !item.is_optional && 
                              item.item_type === newItem.item_type &&
                              item.recipe_id === selected?.id &&
                              item.id !== editingItemId // Exclude current editing item
                            )
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.item_name || 'Unknown'}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                      <div>
                        <label className="block text-xs font-medium mb-1">Takaran Default</label>
                        <input
                          type="text"
                          step="0.01"
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.qty}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Only allow numbers and one dot
                            const sanitized = value
                              .replace(/[^0-9.]/g, '') // Remove non-numeric chars and commas
                              .replace(/(\..*?)\./g, '$1'); // Remove additional dots
                            setNewItem((s) => ({ ...s, qty: sanitized }));
                          }}
                          placeholder="0"
                        />
                      </div>
                  </div>

                  {/* Fourth Row - 3 inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Takaran per-kg</label>
                      <input
                        type="text"
                        step="0.01"
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.qty_per_kg}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers and one dot
                          const sanitized = value
                            .replace(/[^0-9.]/g, '') // Remove non-numeric chars and commas
                            .replace(/(\..*?)\./g, '$1'); // Remove additional dots
                          setNewItem((s) => ({ ...s, qty_per_kg: sanitized }));
                        }}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Harga/kg</label>
                      <input
                        type="text"
                        step="0.01"
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.unit_cost_per_kg}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers and one dot
                          const sanitized = value
                            .replace(/[^0-9.]/g, '') // Remove non-numeric chars and commas
                            .replace(/(\..*?)\./g, '$1'); // Remove additional dots
                          setNewItem((s) => ({ ...s, unit_cost_per_kg: sanitized }));
                        }}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Harga/qty</label>
                      <input
                        type="text"
                        step="0.01"
                        className="border rounded px-3 py-2 w-full text-sm"
                        value={newItem.cost_per_qty}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Only allow numbers and one dot
                          const sanitized = value
                            .replace(/[^0-9.]/g, '') // Remove non-numeric chars and commas
                            .replace(/(\..*?)\./g, '$1'); // Remove additional dots
                          setNewItem((s) => ({ ...s, cost_per_qty: sanitized }));
                        }}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  {/* Fifth Row - Notes */}
                  <div>
                    <label className="block text-xs font-medium mb-1">Catatan</label>
                    <input className="border rounded px-3 py-2 w-full text-sm" value={newItem.note} onChange={(e)=>setNewItem(s=>({...s, note:e.target.value}))} placeholder="Catatan opsional" />
                  </div>
                </div>
              </div>

              {/* Table Section */}
              <div className="w-full lg:w-3/5 xl:w-2/3 p-4 sm:p-6 overflow-y-auto">
                <div className="text-sm font-semibold text-gray-700 mb-3 pb-2 border-b border-gray-200">
                  Daftar Bahan Recipe
                </div>
                
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-sm min-w-[800px]">
                    <thead className="bg-gray-50 sticky top-0 z-10">
                      <tr>
                        <th className="text-left p-2 border-b border-gray-200 font-semibold text-xs">Bahan</th>
                        <th className="text-left p-2 border-b border-gray-200 font-semibold text-xs">Tipe</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Satuan</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Qty</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Qty/kg</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Harga/qty</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Harga/kg</th>
                        <th className="text-center p-2 border-b border-gray-200 font-semibold text-xs">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getGroupedItems().map((group) => {
                        const isExpanded = expandedRows.has(group.default.id);
                        const hasChildren = group.children.length > 0;
                        
                        return (
                          <React.Fragment key={group.default.id}>
                            {/* Default Item Row */}
                            <tr 
                              className={`hover:bg-gray-50 border-b border-gray-100 ${hasChildren ? 'cursor-pointer' : ''}`}
                              onClick={() => hasChildren && toggleAccordion(group.default.id)}
                            >
                              <td className="p-2">
                                <div className="flex items-center gap-2">
                                  {hasChildren && (
                                    <svg 
                                      className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} 
                                      fill="none" 
                                      stroke="currentColor" 
                                      viewBox="0 0 24 24"
                                    >
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                  )}
                                  <div>
                                    <div className="font-medium text-xs">
                                      {getItemDisplayName(group.default, hasChildren)}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="p-2 text-xs">
                                {group.default.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                              </td>
                              <td className="p-2 text-center text-xs">{group.default.unit_name ?? '-'}</td>
                              <td className="p-2 text-center text-xs">{group.default.qty ?? 0}</td>
                              <td className="p-2 text-center text-xs">{group.default.qty_per_kg ?? 0}</td>
                              <td className="p-2 text-center text-xs">{formatRupiah(group.default.cost_per_qty)}</td>
                              <td className="p-2 text-center text-xs">{formatRupiah(group.default.unit_cost_per_kg)}</td>
                              <td className="p-2 text-center">
                                <div className="flex gap-1 justify-center">
                                  <button
                                    className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingItemId(group.default.id);
                                      setOriginalEditItem(group.default);
                                      setNewItem({
                                        item_id: group.default.item_id || "",
                                        unit_id: group.default.unit_id || "",
                                        item_type: group.default.item_type || 'RAW_MATERIAL',
                                        is_optional: group.default.is_optional || false,
                                        parent_item_id: group.default.parent_item_id || "",
                                        qty: group.default.qty != null ? String(group.default.qty) : "",
                                        qty_per_kg: group.default.qty_per_kg != null ? String(group.default.qty_per_kg) : "",
                                        unit_cost_per_kg: group.default.unit_cost_per_kg != null ? String(group.default.unit_cost_per_kg) : "",
                                        cost_per_qty: group.default.cost_per_qty != null ? String(group.default.cost_per_qty) : "",
                                        note: group.default.note || "",
                                      });
                                    }}
                                  >
                                    Edit
                                  </button>
                                  <button 
                                    className="text-red-600 font-semibold underline cursor-pointer text-xs" 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteItem(group.default.id)
                                    }}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                            
                            {/* Optional Items (Accordion Content) */}
                            {isExpanded && group.children.map((child, index) => (
                              <tr key={child.id} className="bg-blue-50 border-b border-gray-100">
                                <td className="p-2">
                                  <div className="pl-5">
                                    <div className="font-medium text-xs text-blue-700">
                                      {getOptionalItemDisplayName(child, index + 1)}
                                    </div>
                                  </div>
                                </td>
                                <td className="p-2 text-xs text-blue-700">
                                  {child.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                                </td>
                                <td className="p-2 text-center text-xs text-blue-700">{child.unit_name ?? '-'}</td>
                                <td className="p-2 text-center text-xs text-blue-700">{child.qty ?? 0}</td>
                                <td className="p-2 text-center text-xs text-blue-700">{child.qty_per_kg ?? 0}</td>
                                <td className="p-2 text-center text-xs text-blue-700">{formatRupiah(child.cost_per_qty)}</td>
                                <td className="p-2 text-center text-xs text-blue-700">{formatRupiah(child.unit_cost_per_kg)}</td>
                                <td className="p-2 text-center">
                                  <div className="flex gap-1 justify-center">
                                    <button
                                      className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingItemId(child.id);
                                        setOriginalEditItem(child);
                                        setNewItem({
                                          item_id: child.item_id || "",
                                          unit_id: child.unit_id || "",
                                          item_type: child.item_type || 'RAW_MATERIAL',
                                          is_optional: child.is_optional || false,
                                          parent_item_id: child.parent_item_id || "",
                                          qty: child.qty != null ? String(child.qty) : "",
                                          qty_per_kg: child.qty_per_kg != null ? String(child.qty_per_kg) : "",
                                          unit_cost_per_kg: child.unit_cost_per_kg != null ? String(child.unit_cost_per_kg) : "",
                                          cost_per_qty: child.cost_per_qty != null ? String(child.cost_per_qty) : "",
                                          note: child.note || "",
                                        });
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button 
                                      className="text-red-600 font-semibold underline cursor-pointer text-xs" 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteItem(child.id)
                                      }}
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        );
                      })}
                      
                      {/* Standalone optional items (without parent) */}
                      {items
                        .filter(item => item.is_optional && !item.parent_item_id)
                        .map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50 border-b border-gray-100">
                            <td className="p-2">
                              <div className="font-medium text-xs text-orange-600">
                                {item.item_name || 'Unknown'} Optional
                              </div>
                            </td>
                            <td className="p-2 text-xs text-orange-600">
                              {item.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                            </td>
                            <td className="p-2 text-center text-xs text-orange-600">{item.unit_name ?? '-'}</td>
                            <td className="p-2 text-center text-xs text-orange-600">{item.qty ?? 0}</td>
                            <td className="p-2 text-center text-xs text-orange-600">{item.qty_per_kg ?? 0}</td>
                            <td className="p-2 text-center text-xs text-orange-600">{formatRupiah(item.cost_per_qty)}</td>
                            <td className="p-2 text-center text-xs text-orange-600">{formatRupiah(item.unit_cost_per_kg)}</td>
                            <td className="p-2 text-center">
                              <div className="flex gap-1 justify-center">
                                <button
                                  className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                  onClick={() => {
                                    setEditingItemId(item.id);
                                    setOriginalEditItem(item);
                                    setNewItem({
                                      item_id: item.item_id || "",
                                      unit_id: item.unit_id || "",
                                      item_type: item.item_type || 'RAW_MATERIAL',
                                      is_optional: item.is_optional || false,
                                      parent_item_id: item.parent_item_id || "",
                                      qty: item.qty != null ? String(item.qty) : "",
                                      qty_per_kg: item.qty_per_kg != null ? String(item.qty_per_kg) : "",
                                      unit_cost_per_kg: item.unit_cost_per_kg != null ? String(item.unit_cost_per_kg) : "",
                                      cost_per_qty: item.cost_per_qty != null ? String(item.cost_per_qty) : "",
                                      note: item.note || "",
                                    });
                                  }}
                                >
                                  Edit
                                </button>
                                <button className="text-red-600 font-semibold underline cursor-pointer text-xs" onClick={() => deleteItem(item.id)}>Hapus</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      
                      {items.length === 0 && (
                        <tr>
                          <td className="p-4 text-center text-gray-500 text-xs" colSpan={8}>Belum ada bahan ditambahkan</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="p-4 sm:p-6 border-t border-gray-200 shrink-0">
              <div className="flex items-center justify-end gap-2">
                <button 
                  onClick={addItem} 
                  className={`px-4 py-2 rounded text-white transition-colors ${
                    isSubmitting || !isFormValid() 
                      ? 'bg-gray-400 cursor-not-allowed' 
                      : 'bg-[#1283e3] hover:bg-blue-600'
                  }`}
                  disabled={isSubmitting || !isFormValid()}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                      </svg>
                      {editingItemId ? "Menyimpan..." : "Menambahkan..."}
                    </span>
                  ) : (
                    editingItemId ? "Simpan Perubahan" : "Tambah Bahan"
                  )}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    className="px-3 py-2 border border-[#d1d5db] rounded text-sm text-[#374151] bg-white hover:bg-[#f3f4f6]"
                    onClick={resetForm}
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-5">
            <div className="font-semibold text-lg mb-2">Hapus Resep</div>
            <div className="text-sm text-[#4b5563] mb-4">
              Apakah Anda yakin ingin menghapus resep
              {" "}
              <span className="font-semibold">{pendingDelete.name || "ini"}</span>
              ?
              <br />
              Tindakan ini akan menghapus semua bahan terkait dan tidak dapat dikembalikan.
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                className="px-4 h-9 rounded border border-[#d1d5db] text-sm text-[#374151] bg-white hover:bg-[#f3f4f6]"
                onClick={() => setPendingDelete(null)}
                disabled={isDeletingRecipe}
              >
                Batal
              </button>
              <button
                className={`px-4 h-9 rounded text-sm transition-colors ${
                  isDeletingRecipe
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-red-600 text-white hover:bg-red-700'
                }`}
                onClick={handleConfirmDelete}
                disabled={isDeletingRecipe}
              >
                {isDeletingRecipe ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                    </svg>
                    Menghapus...
                  </span>
                ) : (
                  'Hapus'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Loading Overlay */}
      {submitStatus !== 'idle' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className={`rounded-lg shadow-lg p-6 max-w-sm mx-4 ${
            submitStatus === 'loading' 
              ? 'bg-blue-500 text-white' 
              : submitStatus === 'success' 
                ? 'bg-green-500 text-white' 
                : 'bg-red-500 text-white'
          }`}>
            <div className="flex flex-col items-center gap-4">
              <div className="flex items-center gap-3">
                {submitStatus === 'loading' ? (
                  <>
                    <svg className="animate-spin h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                ) : submitStatus === 'success' ? (
                  <>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/>
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                ) : (
                  <>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/>
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                )}
              </div>
              
              {submitStatus === 'error' && (
                <div className="flex gap-2">
                  {pendingDeleteItemId && (
                    <button
                      onClick={() => executeDeleteItem(pendingDeleteItemId)}
                      className="px-3 py-1 bg-white text-red-500 rounded text-sm font-medium hover:bg-red-50 transition-colors"
                    >
                      Coba Lagi
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSubmitStatus('idle');
                      setSubmitMessage('');
                      setPendingDeleteItemId(null);
                    }}
                    className="px-3 py-1 bg-white text-red-500 rounded text-sm font-medium hover:bg-red-50 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
