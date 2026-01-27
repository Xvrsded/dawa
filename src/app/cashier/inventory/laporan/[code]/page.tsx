"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../../contexts/AuthContext";
import { useCashierState } from "../../../StateContext";
import TableStockOpname from "../../../components/Inventory/TableStockOpname";
import SaveDraftOpnameModal from "../../../components/Inventory/SaveDraftOpnameModal";
import SODraftResultModal from "../../../components/Inventory/SODraftResultModal";
import SaveOpnameProgressModal from "../../../components/Inventory/SaveOpnameProgressModal";

export default function DynamicLaporanPage() {
  // Hooks
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentSection, setDisplayedSection, setActiveInventoryType, showSODraftResultModal, setShowSODraftResultModal, opnameResults, setOpnameResults, draftOpnameResults, setDraftOpnameResults } = useCashierState();

  // State
  const [loading, setLoading] = useState(true);
  const [categoryData, setCategoryData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"harian" | "mingguan" | "category">("harian");
  const [scheduleDates, setScheduleDates] = useState<any[]>([]);
  const [scheduleMode, setScheduleMode] = useState<string>("");
  const [specialCategories, setSpecialCategories] = useState<any[]>([]);
  const [specialCategoriesLoading, setSpecialCategoriesLoading] = useState(false);
  const [itemCategories, setItemCategories] = useState<any[]>([]);
  const [itemCategoriesLoading, setItemCategoriesLoading] = useState(false);
  const [itemsData, setItemsData] = useState<any>(null);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [tableData, setTableData] = useState<Record<string, any[]>>({});
  const [catatan, setCatatan] = useState<string>(""); // State untuk catatan
  const [isSavingDraft, setIsSavingDraft] = useState(false); // State untuk pencegahan spam klik
  const [selectedSpecialCategory, setSelectedSpecialCategory] = useState<string>(""); // State untuk kategori khusus
  
  // State untuk SaveDraftOpnameModal
  const [showSaveDraftModal, setShowSaveDraftModal] = useState(false);
  const [saveDraftStatus, setSaveDraftStatus] = useState<"loading" | "success" | "error">("loading");
  const [saveDraftError, setSaveDraftError] = useState<string>("");

  // State untuk SaveOpnameProgressModal
  const [showSaveProgressModal, setShowSaveProgressModal] = useState(false);
  const [saveProgressStatus, setSaveProgressStatus] = useState<"loading" | "success" | "error">("loading");
  const [saveProgressError, setSaveProgressError] = useState<string>("");
  const [isSavingReport, setIsSavingReport] = useState(false);

  // State untuk SO Results
  const [soResultsLoading, setSoResultsLoading] = useState(false);
  const [draftResultsLoading, setDraftResultsLoading] = useState(false);

  // State untuk mode edit draft
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingDraft, setEditingDraft] = useState<any>(null);
  const [isCheckingDraftLimit, setIsCheckingDraftLimit] = useState(false);
  const [draftLimitReached, setDraftLimitReached] = useState(false);

  // Load saved data from localStorage on mount
  useEffect(() => {
    const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.tableData) setTableData(parsed.tableData);
        if (parsed.catatan) setCatatan(parsed.catatan);
        if (parsed.selectedSpecialCategory) setSelectedSpecialCategory(parsed.selectedSpecialCategory);
        if (parsed.isEditMode) setIsEditMode(parsed.isEditMode);
        if (parsed.editingDraft) setEditingDraft(parsed.editingDraft);
      } catch (error) {
        console.error('Error loading saved data:', error);
      }
    }
  }, [params?.code]);

  // Save data to localStorage whenever it changes
  useEffect(() => {
    const dataToSave = {
      tableData,
      catatan,
      selectedSpecialCategory,
      isEditMode,
      editingDraft
    };
    localStorage.setItem(`stock-opname-${params?.code as string}`, JSON.stringify(dataToSave));
  }, [tableData, catatan, selectedSpecialCategory, isEditMode, editingDraft, params?.code]);

  // Check if there's any data to show navigation warning
  const hasUnsavedData = () => {
    // Check catatan
    if (catatan && catatan.trim() !== '') return true;
    
    // Check special category for besar_khusus
    const apiCode = (params?.code as string).replace(/-/g, "_");
    if (apiCode === "besar_khusus" && selectedSpecialCategory) return true;
    
    // Check table data
    for (const categoryId in tableData) {
      const categoryItems = tableData[categoryId] || [];
      for (const item of categoryItems) {
        if ((item.qty && item.qty.trim() !== '') || 
            (item.rusak && item.rusak.trim() !== '') || 
            (item.keterangan && item.keterangan.trim() !== '')) {
          return true;
        }
      }
    }
    
    return false;
  };

  // State untuk dynamic inventory types dari API
  const [inventoryTypes, setInventoryTypes] = useState<Array<{
    id: string;
    code: string;
    category: string;
    active?: boolean;
  }>>([]);

  // State untuk complaint data
  const [complaintData, setComplaintData] = useState<Array<{
    complaint_item_id: string;
    item_id: string;
    qty_problem: number;
  }>>([]);

  // Type untuk inventory (dinamis dari API)
  type InventoryType = string;

  // State untuk master stock opname categories yang difilter
  const [masterStockOpnameCategories, setMasterStockOpnameCategories] = useState<Array<{
    id: string;
    code: string;
    name: string;
    description?: string;
    default_frequency: string;
    is_active: boolean;
    category_master_stock_opname_id: string;
  }>>([]);

  // State untuk category master stock opname
  const [categoryMasterStockOpname, setCategoryMasterStockOpname] = useState<Array<{
    id: string;
    code: string;
    name: string;
    description?: string;
    archived: boolean;
  }>>([]);

  // State untuk matched category master
  const [matchedCategoryMaster, setMatchedCategoryMaster] = useState<any>(null);

  // Konfigurasi tema untuk setiap jenis stock opname (dinamis dengan default)
  const inventoryThemeConfig: Record<InventoryType, {
    color: string;
    icon: string;
    displayName: string;
    bgColor: string;
    borderColor: string;
    textColor: string;
  }> = {
    // Default themes untuk backward compatibility
    'bahan_baku_harian': {
      color: 'green',
      icon: '🌿',
      displayName: 'Laporan Bahan Baku Harian',
      bgColor: 'bg-green-50',
      borderColor: 'border-green-400',
      textColor: 'text-green-700'
    },
    'bahan_baku_mingguan': {
      color: 'emerald',
      icon: '🌿',
      displayName: 'Laporan Bahan Baku Mingguan',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-400',
      textColor: 'text-emerald-700'
    },
    'peralatan': {
      color: 'blue',
      icon: '🧰',
      displayName: 'Laporan Peralatan',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-400',
      textColor: 'text-blue-700'
    },
    'besar_rutin': {
      color: 'orange',
      icon: '🗓️',
      displayName: 'Laporan Besar Rutin',
      bgColor: 'bg-orange-50',
      borderColor: 'border-orange-400',
      textColor: 'text-orange-700'
    },
    'besar_khusus': {
      color: 'red',
      icon: '🔍',
      displayName: 'Laporan Besar Khusus',
      bgColor: 'bg-red-50',
      borderColor: 'border-red-400',
      textColor: 'text-red-700'
    }
  };

  // Helper untuk generate theme config berdasarkan code
  const generateThemeConfig = (code: string, category: string) => {
    const colorMap: Record<string, { color: string; icon: string; bgColor: string; borderColor: string; textColor: string }> = {
      'bahan_baku_harian': {
        color: 'green',
        icon: '🌿',
        bgColor: 'bg-green-50',
        borderColor: 'border-green-400',
        textColor: 'text-green-700'
      },
      'bahan_baku_mingguan': {
        color: 'emerald',
        icon: '🌿',
        bgColor: 'bg-emerald-50',
        borderColor: 'border-emerald-400',
        textColor: 'text-emerald-700'
      },
      'peralatan': {
        color: 'blue',
        icon: '🧰',
        bgColor: 'bg-blue-50',
        borderColor: 'border-blue-400',
        textColor: 'text-blue-700'
      },
      'besar_rutin': {
        color: 'orange',
        icon: '�️',
        bgColor: 'bg-orange-50',
        borderColor: 'border-orange-400',
        textColor: 'text-orange-700'
      },
      'besar_khusus': {
        color: 'red',
        icon: '�',
        bgColor: 'bg-red-50',
        borderColor: 'border-red-400',
        textColor: 'text-red-700'
      }
    };

    const defaultTheme = {
      color: 'gray',
      icon: '📋',
      bgColor: 'bg-gray-50',
      borderColor: 'border-gray-400',
      textColor: 'text-gray-700'
    };

    // Prioritaskan exact code match
    const theme = colorMap[code] || defaultTheme;
    
    return {
      ...theme,
      displayName: `Laporan ${category}`
    };
  };

  // Fetch category master stock opname dari API
  const fetchCategoryMasterStockOpname = async () => {
    try {
      console.log('🔄 Fetching category master stock opname...');
      const response = await fetch('/api/category-master-stock-opname');
      const result = await response.json();
      
      if (result.success && result.data) {
        const categories = result.data.map((item: any) => ({
          id: item.id,
          code: item.code,
          name: item.name,
          description: item.description,
          archived: item.archived
        }));
        
        console.log('📦 Category master stock opname from API:', categories);
        setCategoryMasterStockOpname(categories);
        
        // Cari code yang cocok dengan URL dinamis
        const urlCode = (params?.code as string).replace(/-/g, "_");
        console.log('🔍 URL Code to match:', urlCode);
        
        const matchedCategory = categories.find((cat: any) => 
          cat.code.toLowerCase().includes(urlCode.toLowerCase()) || 
          urlCode.toLowerCase().includes(cat.code.toLowerCase())
        );
        
        if (matchedCategory) {
          console.log('✅ Found matching category:', matchedCategory);
          console.log(`🎯 Match found: "${matchedCategory.code}" matches URL "${urlCode}"`);
          setMatchedCategoryMaster(matchedCategory);
          
          // Fetch master stock opname categories yang difilter berdasarkan category master
          await fetchMasterStockOpnameCategories(matchedCategory.id);
        } else {
          console.log('❌ No matching category found for URL:', urlCode);
          console.log('📋 Available codes:', categories.map((c: any) => c.code));
          setMatchedCategoryMaster(null);
        }
        
        return matchedCategory;
      } else {
        console.warn('❌ Failed to fetch category master stock opname:', result.message);
        return null;
      }
    } catch (error) {
      console.error('❌ Error fetching category master stock opname:', error);
      return null;
    }
  };

  // Fetch master stock opname categories yang difilter berdasarkan category master
  const fetchMasterStockOpnameCategories = async (categoryMasterId: string) => {
    try {
      console.log('🔄 Fetching master stock opname categories for category master:', categoryMasterId);
      const response = await fetch('/api/stock-opname-category');
      const result = await response.json();
      
      if (result.success && result.data) {
        // Filter berdasarkan category_master_stock_opname_id dan is_active = true
        const filteredCategories = result.data
          .filter((item: any) => 
            item.category_master_stock_opname_id === categoryMasterId && 
            item.is_active === true
          )
          .map((item: any) => ({
            id: item.id,
            code: item.code,
            name: item.name,
            description: item.description,
            default_frequency: item.default_frequency,
            is_active: item.is_active,
            category_master_stock_opname_id: item.category_master_stock_opname_id
          }));
        
        console.log('📦 Filtered master stock opname categories:', filteredCategories);
        setMasterStockOpnameCategories(filteredCategories);
        
        // Set active tab berdasarkan frequency pertama jika ada
        if (filteredCategories.length > 0) {
          const firstCategory = filteredCategories[0];
          let tabValue: string = firstCategory.default_frequency;
          
          // Map frequency ke tab value
          if (tabValue === 'daily') tabValue = 'harian';
          else if (tabValue === 'weekly') tabValue = 'mingguan';
          else if (tabValue === 'monthly') tabValue = 'category';
          
          setActiveTab(tabValue as any);
          console.log(`🎯 Set active tab to: ${tabValue}`);
        }
        
        return filteredCategories;
      } else {
        console.warn('❌ Failed to fetch master stock opname categories:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching master stock opname categories:', error);
      return [];
    }
  };

  // Fetch inventory types dari API
  const fetchInventoryTypes = async () => {
    try {
      console.log('🔄 Fetching inventory types...');
      const response = await fetch('/api/stock-opname-category');
      const result = await response.json();
      
      if (result.success && result.data) {
        const types = result.data.map((item: any) => ({
          id: item.id,
          code: item.code,
          category: item.category_name || 'Unknown',
          active: item.is_active
        }));
        
        console.log('📦 Inventory types from API:', types);
        setInventoryTypes(types);
        
        // Generate theme config untuk setiap type
        const themeConfig: Record<InventoryType, any> = {};
        types.forEach((type: any) => {
          const theme = generateThemeConfig(type.code, type.category);
          themeConfig[type.code] = theme;
          console.log(`🎨 Generated theme for ${type.code}:`, theme);
        });
        
        return types;
        // Update inventoryThemeConfig
        // Object.assign(inventoryThemeConfig, themeConfig);
        console.log('✅ Updated inventoryThemeConfig:', inventoryThemeConfig);
      } else {
        console.warn('❌ Failed to fetch inventory types:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching inventory types:', error);
      return [];
    }
  };

  // Fetch complaint data dari API
  const fetchComplaintData = async () => {
    try {
      console.log('🔄 Fetching complaint data...');
      const response = await fetch('/api/inventory-complaint-system');
      const result = await response.json();
      
      if (result.success && result.data) {
        const complaints = result.data.map((item: any) => ({
          complaint_item_id: item.complaint_item_id,
          item_id: item.item_id,
          qty_problem: parseFloat(item.qty_problem) || 0
        }));
        
        console.log('📦 Complaint data from API:', complaints);
        setComplaintData(complaints);
        return complaints;
      } else {
        console.warn('❌ Failed to fetch complaint data:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching complaint data:', error);
      return [];
    }
  };

  // Helper function untuk mendapatkan UUID berdasarkan code
  const getSoCategoryId = (code: string): string => {
    console.log('🔍 getSoCategoryId called with:', code);
    console.log('📦 Available inventoryTypes:', inventoryTypes);
    
    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      console.error('❌ inventoryTypes is empty or not loaded yet');
      throw new Error('Data kategori stock opname belum dimuat. Silakan refresh halaman dan tunggu beberapa saat.');
    }
    
    const inventoryType = inventoryTypes.find(type => type.code === code);
    console.log('🎯 Found inventoryType:', inventoryType);
    
    if (!inventoryType) {
      console.error(`❌ Inventory type dengan code "${code}" tidak ditemukan`);
      console.log('📋 Available codes:', inventoryTypes.map(t => t.code));
      throw new Error(`Kategori stock opname dengan code "${code}" tidak ditemukan. Silakan refresh halaman.`);
    }
    
    if (!inventoryType.id) {
      console.error(`❌ Inventory type dengan code "${code}" tidak memiliki ID`);
      throw new Error(`Kategori stock opname dengan code "${code}" tidak memiliki ID yang valid. Silakan refresh halaman.`);
    }
    
    console.log('✅ Returning UUID:', inventoryType.id);
    return inventoryType.id;
  };

  // Fetch inventory types dan category master stock opname saat component mount
  useEffect(() => {
    fetchInventoryTypes();
    fetchCategoryMasterStockOpname();
    fetchComplaintData();
  }, []);

  interface InventoryRow {
    no: number;
    name: string;
    stn: string;
    qty: string;
    rusak: string;
    keterangan: string;
    itemId?: string;
    unitId?: string;
    complaintItemId?: string; // Add complaintItemId property
    minRusakFromComplaint?: number;
    complaintItemIds?: string[];
    }

  // Ambil code dari URL params
  const code = params?.code as string;
  const apiCode = code.replace(/-/g, "_");

  // Fetch SO Results dari API
  const fetchSOResults = async () => {
    if (!user || !apiCode) return;
    
    setSoResultsLoading(true);
    try {
      // Hitung tanggal 1 bulan yang lalu
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const fromDate = oneMonthAgo.toISOString().split('T')[0];
      
      const response = await fetch(`/api/stock-opname?so_category=${apiCode}&from_date=${fromDate}&status=success`);
      const result = await response.json();
      
      if (result.success && result.data) {
        // Map data untuk memenuhi kebutuhan modal
        const mappedResults = result.data.map((item: any) => ({
          ...item,
          opname_type: item.category_code || apiCode,
          report_number: item.report_number || `SO-${item.id?.slice(0, 8).toUpperCase()}`,
          opname_date: item.opname_date,
          periode: item.periode_date || '-',
          status: item.status,
          created_at: item.created_at,
          theme_config: inventoryThemeConfig[item.category_code as InventoryType] || inventoryThemeConfig[apiCode as InventoryType]
        }));
        
        setOpnameResults(mappedResults);
      } else {
        console.warn('Failed to fetch SO results:', result.message);
        setOpnameResults([]);
      }
    } catch (error) {
      console.error('Error fetching SO results:', error);
      setOpnameResults([]);
    } finally {
      setSoResultsLoading(false);
    }
  };

  // Fetch Draft Results dari API
  const fetchDraftResults = async () => {
    if (!user || !apiCode) return;
    
    setDraftResultsLoading(true);
    try {
      const response = await fetch(`/api/stock-opname?so_category=${apiCode}&status=draft`);
      const result = await response.json();
      
      if (result.success && result.data) {
        // Map data untuk memenuhi kebutuhan modal
        const mappedDrafts = result.data.map((item: any) => ({
          ...item,
          opname_type: item.category_code || apiCode,
          report_number: item.report_number || `DRAFT-${item.id?.slice(0, 8).toUpperCase()}`,
          opname_date: item.opname_date,
          periode: item.periode_date || '-',
          status: item.status,
          created_at: item.created_at,
          theme_config: inventoryThemeConfig[item.category_code as InventoryType] || inventoryThemeConfig[apiCode as InventoryType]
        }));
        
        // console.log(`📋 Fetched ${mappedDrafts.length} drafts for ${apiCode}`);
        setDraftOpnameResults(mappedDrafts);
      } else {
        console.warn('Failed to fetch draft results:', result.message);
        setDraftOpnameResults([]);
      }
    } catch (error) {
      console.error('Error fetching draft results:', error);
      setDraftOpnameResults([]);
    } finally {
      setDraftResultsLoading(false);
    }
  };

  // Load SO results saat component mount dan saat user/code berubah
  useEffect(() => {
    if (user && apiCode) {
      fetchSOResults();
      fetchDraftResults();
    }
  }, [user, apiCode]);

  // Reset mode edit saat pindah halaman (route change)
  useEffect(() => {
    const handleRouteChange = () => {
      setIsEditMode(false);
      setEditingDraft(null);
      // Update localStorage untuk reset mode edit
      const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
      if (savedData) {
        try {
          const parsed = JSON.parse(savedData);
          parsed.isEditMode = false;
          parsed.editingDraft = null;
          localStorage.setItem(`stock-opname-${params?.code as string}`, JSON.stringify(parsed));
        } catch (error) {
          console.error('Error updating localStorage on route change:', error);
        }
      }
    };

    // Listen untuk popstate (browser back/forward)
    window.addEventListener('popstate', handleRouteChange);
    
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
    };
  }, [params?.code]);

  // Check draft limit when not in edit mode
  useEffect(() => {
    if (!isEditMode && user && apiCode) {
      checkDraftLimit();
    }
  }, [isEditMode, user, apiCode]);

  // Handle when draft is deleted
  const handleDraftDeleted = () => {
    // Fetch draft results again to refresh the data
    fetchDraftResults();
    // Check draft limit again after deletion
    if (!isEditMode) {
      checkDraftLimit();
    }
  };

  // Handle edit draft
  const handleEditDraft = async (draft: any) => {
    try {
      // Fetch draft data with items using user_id filter to get specific draft
      const response = await fetch(`/api/stock-opname?status=draft&user_id=${draft.user_id}`);
      const result = await response.json();
      
      if (result.success && result.data && result.data.length > 0) {
        // Find the specific draft by id
        const draftData = result.data.find((item: any) => item.id === draft.id);
        
        if (!draftData) {
          alert('Data draft tidak ditemukan');
          return;
        }
        
        // Set edit mode and draft data
        setIsEditMode(true);
        setEditingDraft(draftData);
        
        // Close modal
        setShowSODraftResultModal(false);
        
        // Set form data from draft
        if (draftData.note) {
          setCatatan(draftData.note);
        }
        
        // Set special category for besar_khusus
        if (code.replace(/-/g, "_") === "besar_khusus" && draftData.special_category_id) {
          setSelectedSpecialCategory(draftData.special_category_id);
        }
        
        // Load draft items into table
        if (draftData.items && draftData.items.length > 0) {
          const updatedTableData: Record<string, any[]> = {};
          
          // Initialize with existing table structure
          Object.keys(tableData).forEach(categoryId => {
            updatedTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          
          // Map draft items to table by item_id
          draftData.items.forEach((draftItem: any) => {
            if (draftItem.item_id) {
              // Find matching item in table data
              Object.keys(updatedTableData).forEach(categoryId => {
                const categoryItems = updatedTableData[categoryId];
                const matchingItem = categoryItems.find(tableItem => 
                  tableItem.itemId === draftItem.item_id
                );
                
                if (matchingItem) {
                  matchingItem.qty = draftItem.qty?.toString() || "";
                  matchingItem.rusak = draftItem.damaged?.toString() || "";
                  matchingItem.keterangan = draftItem.description || "";
                }
              });
            }
          });
          
          setTableData(updatedTableData);
        }
        
        console.log('✅ Draft loaded for editing:', draftData);
      } else {
        alert(`Gagal memuat data draft: ${result.message || 'Data tidak ditemukan'}`);
      }
    } catch (error) {
      console.error('Error loading draft for edit:', error);
      alert('Terjadi kesalahan saat memuat data draft');
    }
  };

  // Handler functions untuk table
  const handleCellChange = (categoryId: string, rowIndex: number, columnKey: string, value: any) => {
    setTableData(prev => ({
      ...prev,
      [categoryId]: prev[categoryId]?.map((row, index) => {
        if (index === rowIndex) {
          // Untuk kolom "rusak" pada complaint items - auto-correction real-time
          if (columnKey === 'rusak' && row.complaintItemId) {
            const complaint = complaintData.find(c => c.complaint_item_id === row.complaintItemId);
            if (complaint) {
              const minValue = complaint.qty_problem;
              
              // Auto-correction untuk input yang lebih kecil dari minimum
              if (value && value.trim() !== "") {
                const numValue = parseFloat(value);
                if (!isNaN(numValue) && numValue < minValue) {
                  console.log(`🔄 Auto-corrected rusak value from "${value}" to minimum ${minValue} for ${row.name}`);
                  return { ...row, [columnKey]: String(minValue) };
                }
              }
              
              // Allow empty value during editing (user-friendly)
              return { ...row, [columnKey]: value };
            }
          }
          
          return { ...row, [columnKey]: value };
        }
        return row;
      })
    }));
  };

  // Handler untuk onBlur event - auto-restore complaint minimum value
  const handleCellBlur = (categoryId: string, rowIndex: number, columnKey: string, value: any) => {
    // Khusus untuk kolom "rusak" pada complaint items
    if (columnKey === 'rusak') {
      setTableData(prev => ({
        ...prev,
        [categoryId]: prev[categoryId]?.map((row, index) => {
          if (index === rowIndex && row.complaintItemId) {
            const complaint = complaintData.find(c => c.complaint_item_id === row.complaintItemId);
            if (complaint) {
              const numValue = parseFloat(value) || 0;
              const minValue = complaint.qty_problem;
              
              // Auto-restore ke minimum jika kosong atau kurang dari minimum
              if (!value || value.trim() === "" || numValue < minValue) {
                console.log(`� Auto-restored rusak value from "${value}" to minimum ${minValue} for ${row.name}`);
                return { ...row, [columnKey]: String(minValue) };
              }
            }
          }
          return row;
        })
      }));
    }
  };

  const handleRowAction = (categoryId: string, rowIndex: number, action: string) => {
    if (action === "reset") {
      if (isEditMode && editingDraft && editingDraft.items) {
        // Reset to draft data in edit mode
        const tableItem = tableData[categoryId]?.[rowIndex];
        if (tableItem && tableItem.itemId) {
          const draftItem = editingDraft.items.find((dItem: any) => 
            dItem.item_id === tableItem.itemId
          );
          
          if (draftItem) {
            setTableData(prev => ({
              ...prev,
              [categoryId]: prev[categoryId]?.map((row, index) => 
                index === rowIndex 
                  ? { 
                      ...row, 
                      qty: draftItem.qty?.toString() || "", 
                      rusak: draftItem.damaged?.toString() || "", 
                      keterangan: draftItem.description || "" 
                    } 
                  : row
              )
            }));
          } else {
            // Reset to empty if no matching draft item
            setTableData(prev => ({
              ...prev,
              [categoryId]: prev[categoryId]?.map((row, index) => 
                index === rowIndex ? { ...row, qty: "", rusak: "", keterangan: "" } : row
              )
            }));
          }
        }
      } else {
        // Reset to empty in normal mode
        setTableData(prev => ({
          ...prev,
          [categoryId]: prev[categoryId]?.map((row, index) => 
            index === rowIndex ? { ...row, qty: "", rusak: "", keterangan: "" } : row
          )
        }));
      }
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    if (isEditMode && hasUnsavedData()) {
      if (window.confirm("Apakah Anda yakin ingin membatalkan edit? Perubahan akan hilang.")) {
        resetToDefault();
      }
    } else if (hasUnsavedData()) {
      if (window.confirm("Apakah Anda yakin ingin membatalkan? Semua data akan direset.")) {
        resetToDefault();
      }
    } else {
      resetToDefault();
    }
  };

  // Reset to default state
  const resetToDefault = () => {
    setIsEditMode(false);
    setEditingDraft(null);
    setCatatan("");
    setSelectedSpecialCategory("");
    
    // Reset table data to empty
    const resetTableData: Record<string, any[]> = {};
    Object.keys(tableData).forEach(categoryId => {
      resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
        ...item,
        qty: "",
        rusak: "",
        keterangan: ""
      })) || [];
    });
    setTableData(resetTableData);
  };

  // Modified handleCategoryReset for edit mode
  const handleCategoryReset = (categoryId: string) => {
    const categoryData = tableData[categoryId] || [];
    
    // Check if any row has data in qty, rusak, or keterangan (excluding complaint data)
    const hasData = categoryData.some((row: any) => 
      (row.qty && row.qty.trim() !== "") || 
      (row.keterangan && row.keterangan.trim() !== "" && !row.keterangan.includes("Rusak di sebabkan oleh Kiriman Stock terbaru"))
    );

    if (hasData) {
      // Show confirmation if there's data
      if (window.confirm("Apakah Anda yakin ingin mereset table ini? Data complaint akan tetap dipertahankan.")) {
        if (isEditMode && editingDraft && editingDraft.items) {
          // Reset to draft data in edit mode, but preserve complaint data
          const resetData = tableData[categoryId]?.map((item: any) => {
            const draftItem = editingDraft.items.find((dItem: any) => 
              dItem.item_id === item.itemId
            );
            
            // Cek apakah item ini ada di complaint data
            const complaint = complaintData.find(c => c.item_id === item.itemId);
            
            if (draftItem) {
              return {
                ...item,
                qty: draftItem.qty?.toString() || "",
                rusak: complaint ? String(complaint.qty_problem) : (draftItem.damaged?.toString() || ""),
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : (draftItem.description || ""),
                complaintItemId: complaint?.complaint_item_id
              };
            } else {
              return {
                ...item,
                qty: "",
                rusak: complaint ? String(complaint.qty_problem) : "",
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
                complaintItemId: complaint?.complaint_item_id
              };
            }
          }) || [];
          
          setTableData(prev => ({
            ...prev,
            [categoryId]: resetData
          }));
        } else {
          // Reset to empty in normal mode, but preserve complaint data
          setTableData(prev => ({
            ...prev,
            [categoryId]: prev[categoryId]?.map((row: any) => {
              // Cek apakah item ini ada di complaint data
              const complaint = complaintData.find(c => c.item_id === row.itemId);
              
              return {
                ...row,
                qty: "",
                rusak: complaint ? String(complaint.qty_problem) : "",
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
                complaintItemId: complaint?.complaint_item_id
              };
            })
          }));
        }
      }
    } else {
      // Reset directly if no data, but preserve complaint data
      if (isEditMode && editingDraft && editingDraft.items) {
        // Reset to draft data in edit mode, but preserve complaint data
        const resetData = tableData[categoryId]?.map((item: any) => {
          const draftItem = editingDraft.items.find((dItem: any) => 
            dItem.item_id === item.itemId
          );
          
          // Cek apakah item ini ada di complaint data
          const complaint = complaintData.find(c => c.item_id === item.itemId);
          
          if (draftItem) {
            return {
              ...item,
              qty: draftItem.qty?.toString() || "",
              rusak: complaint ? String(complaint.qty_problem) : (draftItem.damaged?.toString() || ""),
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : (draftItem.description || ""),
              complaintItemId: complaint?.complaint_item_id
            };
          } else {
            return {
              ...item,
              qty: "",
              rusak: complaint ? String(complaint.qty_problem) : "",
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
              complaintItemId: complaint?.complaint_item_id
            };
          }
        }) || [];
        
        setTableData(prev => ({
          ...prev,
          [categoryId]: resetData
        }));
      } else {
        // Reset to empty in normal mode, but preserve complaint data
        setTableData(prev => ({
          ...prev,
          [categoryId]: prev[categoryId]?.map((row: any) => {
            // Cek apakah item ini ada di complaint data
            const complaint = complaintData.find(c => c.item_id === row.itemId);
            
            return {
              ...row,
              qty: "",
              rusak: complaint ? String(complaint.qty_problem) : "",
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
              complaintItemId: complaint?.complaint_item_id
            };
          })
        }));
      }
    }
  };

  // Helper function to format date in Indonesian format
  const formatDateIndonesian = (date: Date) => {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const dayName = days[date.getDay()];
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();

    return `${dayName}, ${day} ${month} ${year}`;
  };

  // Helper function to get SO data for table header
  const getSOData = () => {
    if (!scheduleDates || scheduleDates.length === 0) {
      return {
        date: formatDateIndonesian(new Date()), // Default to today
        type: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"
      };
    }

    // Get current time
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    today.setHours(0, 0, 0, 0);
    
    // Filter dates that are not in the past (using 'date' field)
    const futureDates = scheduleDates.filter(dateObj => {
      if (!dateObj || !dateObj.date) return false;
      const scheduleDate = new Date(dateObj.date);
      scheduleDate.setHours(0, 0, 0, 0);
      return scheduleDate.getTime() >= today.getTime();
    });

    // Find the closest date
    let closestDate = null;
    if (futureDates.length > 0) {
      // Sort future dates to find the closest one
      futureDates.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return dateA.getTime() - dateB.getTime();
      });
      closestDate = futureDates[0];
    } else {
      // If no future dates, use the latest date from all dates
      const sortedDates = [...scheduleDates].sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return dateB.getTime() - dateA.getTime(); // Sort descending (latest first)
      });
      closestDate = sortedDates[0];
    }

    // Format date as Indonesian format
    let formattedDate: string;
    if (closestDate && closestDate.date) {
      const dateObj = new Date(closestDate.date);
      formattedDate = formatDateIndonesian(dateObj);
    } else {
      formattedDate = formatDateIndonesian(new Date()); // Default to today
    }

    // Get inventory type display name
    const apiCode = code.replace(/-/g, "_");
    const displayName = inventoryThemeConfig[apiCode as InventoryType]?.displayName || "Stock Opname";

    return {
      date: formattedDate,
      type: displayName
    };
  };

  // Check draft limit for current user and SO type
  const checkDraftLimit = async () => {
    if (!user || !apiCode) return false;
    
    setIsCheckingDraftLimit(true);
    try {
      // Add small delay to ensure database operations are completed
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Get current outlet and user info
      const [outletResponse, userResponse] = await Promise.all([
        fetch('/api/outlet/current'),
        fetch('/api/auth/me')
      ]);
      
      if (!outletResponse.ok || !userResponse.ok) {
        console.error('Failed to fetch user/outlet info');
        return false;
      }
      
      const outletData = await outletResponse.json();
      const userData = await userResponse.json();
      
      // Check existing drafts for this SO type, outlet, and user
      const draftResponse = await fetch(
        `/api/stock-opname?so_category=${apiCode}&status=draft&outlet_id=${outletData.data.id}&user_id=${userData.user.id}`
      );
      
      if (!draftResponse.ok) {
        console.error('Failed to check draft limit');
        return false;
      }
      
      const draftResult = await draftResponse.json();
      const currentDraftCount = draftResult.data?.length || 0;
      
      console.log(`📊 Draft count check: ${currentDraftCount}/3 for ${apiCode}`);
      
      // Check if limit reached (max 3 drafts)
      const limitReached = currentDraftCount >= 3;
      setDraftLimitReached(limitReached);
      
      return limitReached;
    } catch (error) {
      console.error('Error checking draft limit:', error);
      return false;
    } finally {
      setIsCheckingDraftLimit(false);
    }
  };

  // Handler untuk menyimpan draft
  const handleSaveDraft = async () => {
    console.log('🔘 handleSaveDraft called');
    console.log('📊 Current state:', {
      isSavingDraft,
      isEditMode,
      inventoryTypes: inventoryTypes?.length || 0,
      apiCode,
      selectedSpecialCategory,
      tableDataKeys: Object.keys(tableData),
      hasData: Object.keys(tableData).some(catId => 
        tableData[catId]?.some((item: any) => 
          (item.qty && item.qty.trim() !== '') || 
          (item.rusak && item.rusak.trim() !== '') || 
          (item.keterangan && item.keterangan.trim() !== '')
        )
      )
    });

    if (isSavingDraft) {
      console.log('❌ Early return: isSavingDraft is true');
      return; // Pencegahan spam klik
    }

    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      console.log('❌ Early return: inventoryTypes is empty');
      alert('Data kategori stock opname belum dimuat. Silakan tunggu beberapa saat dan coba lagi.');
      return;
    }

    // Check if we're in default mode and need to check draft limit
    if (!isEditMode) {
      const limitReached = await checkDraftLimit();
      if (limitReached) {
        return; // Don't proceed if limit reached
      }
    }

    setIsSavingDraft(true);
    setShowSaveDraftModal(true);
    setSaveDraftStatus("loading");
    setSaveDraftError("");
    
    try {
      // Dapatkan tanggal terdekat dari scheduleDates
      let closestDateId = null;
      let opnameDate = new Date().toISOString().split('T')[0]; // Default ke hari ini

      if (scheduleDates && scheduleDates.length > 0) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        today.setHours(0, 0, 0, 0);
        
        // Filter dates that are not in the past
        const futureDates = scheduleDates.filter(dateObj => {
          if (!dateObj || !dateObj.date) return false;
          const scheduleDate = new Date(dateObj.date);
          scheduleDate.setHours(0, 0, 0, 0);
          return scheduleDate.getTime() >= today.getTime();
        });

        if (futureDates.length > 0) {
          // Sort future dates to find the closest one
          futureDates.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateA.getTime() - dateB.getTime();
          });
          closestDateId = futureDates[0].id;
          opnameDate = futureDates[0].date;
        } else {
          // If no future dates, use the latest date
          const sortedDates = [...scheduleDates].sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateB.getTime() - dateA.getTime();
          });

          closestDateId = sortedDates[0].id;
          opnameDate = sortedDates[0].date;
        }
      }

      // Kumpulkan semua item dari semua category
      const allItems: any[] = [];
      Object.keys(tableData).forEach(categoryId => {
        const categoryItems = tableData[categoryId] || [];
        categoryItems.forEach((item: any) => {
          // Hanya tambahkan item yang memiliki data
          if ((item.qty && item.qty.trim() !== '') || 
              (item.rusak && item.rusak.trim() !== '') || 
              (item.keterangan && item.keterangan.trim() !== '')) {
            allItems.push({
              item_id: item.itemId || null,
              unit_id: item.unitId || null,
              qty: item.qty || 0,
              damaged: item.rusak || 0,
              description: item.keterangan || ''
            });
          }
        });
      });

      console.log('📦 Collected items:', allItems.length, 'items from', Object.keys(tableData).length, 'categories');

      if (allItems.length === 0) {
        console.log('❌ Early return: No items to save');
        setSaveDraftStatus("error");
        setSaveDraftError("Tidak ada data untuk disimpan. Mohon isi minimal satu item.");
        setIsSavingDraft(false);
        return;
      }

      // Validasi khusus untuk Besar Khusus - wajib pilih Keterangan Stock Opname
      console.log('🔍 Validasi Besar Khusus:', {
        apiCode,
        isBesarKhusus: apiCode === "besar_khusus",
        selectedSpecialCategory,
        hasSelectedCategory: !!selectedSpecialCategory
      });

      if (apiCode === "besar_khusus" && !selectedSpecialCategory) {
        console.log('❌ Early return: Besar Khusus tanpa kategori');
        setSaveDraftStatus("error");
        setSaveDraftError("Mohon pilih Keterangan Stock Opname terlebih dahulu.");
        setIsSavingDraft(false);
        return;
      }

      // Dapatkan so_category dari code atau dari draft yang sedang diedit
      let soCategory;
      try {
        if (isEditMode && editingDraft && editingDraft.so_category) {
          // Gun UUID dari draft yang sedang diedit
          soCategory = editingDraft.so_category;
        } else {
          // Untuk draft baru, dapatkan UUID berdasarkan code
          soCategory = getSoCategoryId(code.replace(/-/g, "_"));
        }
      } catch (error) {
        setSaveDraftStatus("error");
        setSaveDraftError(error instanceof Error ? error.message : "Kategori stock opname tidak ditemukan");
        setIsSavingDraft(false);
        return;
      }

      let response;
      let result;

      if (isEditMode && editingDraft) {
        // Update existing draft
        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'draft'
        };

        console.log('📤 Updating draft data:', payload);

        response = await fetch(`/api/stock-opname?id=${editingDraft.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          console.log('✅ Draft saved successfully:', result.data);
          
          // Tutup modal setelah success
          setTimeout(() => {
            setShowSaveDraftModal(false);
            console.log('🔒 SaveDraftModal closed');
          }, 1500); // Tutup setelah 1.5 detik

          // Clear edit mode after successful update
          setIsEditMode(false);
          setEditingDraft(null);
          
          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);
          
          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");
          
          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);
          
          // Fetch draft results again to refresh the data
          fetchDraftResults();
          
          setSaveDraftStatus("success");
        } else {
          setSaveDraftStatus("error");
          setSaveDraftError(result.message || "Gagal memperbarui draft.");
          console.error('❌ Failed to update draft:', result);
        }
      } else {
        // Create new draft
        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'draft'
        };

        console.log('📤 Sending draft data:', payload);

        response = await fetch('/api/stock-opname', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);
          
          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");
          
          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);
          
          // Fetch draft results again to refresh the data
          fetchDraftResults();
          
          // Check draft limit again after creating new draft
          checkDraftLimit();
          
          // Tutup modal setelah success
          setTimeout(() => {
            setShowSaveDraftModal(false);
            console.log('🔒 SaveDraftModal closed');
          }, 1500); // Tutup setelah 1.5 detik
          
          setSaveDraftStatus("success");
          console.log('✅ Draft saved successfully:', result.data);
        } else {
          setSaveDraftStatus("error");
          setSaveDraftError(result.message || "Gagal menyimpan draft.");
          console.error('❌ Failed to save draft:', result);
        }
      }
    } catch (error) {
      console.error('❌ Error saving draft:', error);
      setSaveDraftStatus("error");
      setSaveDraftError("Terjadi kesalahan saat menyimpan draft. Silakan coba lagi.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler untuk menyimpan laporan (POST untuk baru, PUT untuk update draft)
  const handleSaveReport = async () => {
    if (isSavingReport) return; // Pencegahan spam klik

    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      alert('Data kategori stock opname belum dimuat. Silakan tunggu beberapa saat dan coba lagi.');
      return;
    }

    setIsSavingReport(true);
    setShowSaveProgressModal(true);
    setSaveProgressStatus("loading");
    setSaveProgressError("");
    
    try {
      // Validasi data
      if (!selectedSpecialCategory && apiCode === "besar_khusus") {
        setSaveProgressStatus("error");
        setSaveProgressError("Mohon pilih Keterangan Stock Opname terlebih dahulu.");
        return;
      }

      // Kumpulkan semua item dari semua category
      const allItems: any[] = [];
      Object.keys(tableData).forEach(categoryId => {
        const categoryItems = tableData[categoryId] || [];
        categoryItems.forEach((item: any) => {
          // Hanya tambahkan item yang memiliki data
          if ((item.qty && item.qty.trim() !== '') || 
              (item.rusak && item.rusak.trim() !== '') || 
              (item.keterangan && item.keterangan.trim() !== '')) {
            allItems.push({
              item_id: item.itemId || null,
              unit_id: item.unitId || null,
              qty: item.qty || 0,
              damaged: item.rusak || 0,
              description: item.keterangan || ''
            });
          }
        });
      });

      if (allItems.length === 0) {
        setSaveProgressStatus("error");
        setSaveProgressError("Tidak ada data untuk disimpan. Mohon isi minimal satu item.");
        return;
      }

      // Dapatkan tanggal terdekat dari scheduleDates
      let closestDateId = null;
      let opnameDate = new Date().toISOString().split('T')[0]; // Default ke hari ini

      if (scheduleDates && scheduleDates.length > 0) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        today.setHours(0, 0, 0, 0);
        
        // Filter dates that are not in the past
        const futureDates = scheduleDates.filter(dateObj => {
          if (!dateObj || !dateObj.date) return false;
          const scheduleDate = new Date(dateObj.date);
          scheduleDate.setHours(0, 0, 0, 0);
          return scheduleDate.getTime() >= today.getTime();
        });

        if (futureDates.length > 0) {
          // Sort future dates to find the closest one
          futureDates.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateA.getTime() - dateB.getTime();
          });
          closestDateId = futureDates[0].id;
          opnameDate = futureDates[0].date;
        } else {
          // If no future dates, use the latest date
          const sortedDates = [...scheduleDates].sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateB.getTime() - dateA.getTime();
          });
          closestDateId = sortedDates[0].id;
          opnameDate = sortedDates[0].date;
        }
      }

      // Dapatkan so_category dari code atau dari draft yang sedang diedit
      let soCategory;
      try {
        if (isEditMode && editingDraft && editingDraft.so_category) {
          // Gun UUID dari draft yang sedang diedit
          soCategory = editingDraft.so_category;
        } else {
          // Untuk laporan baru, dapatkan UUID berdasarkan code
          soCategory = getSoCategoryId(code.replace(/-/g, "_"));
        }
      } catch (error) {
        setSaveProgressStatus("error");
        setSaveProgressError(error instanceof Error ? error.message : "Kategori stock opname tidak ditemukan");
        setIsSavingReport(false);
        return;
      }

      let response;
      let result;

      if (isEditMode && editingDraft) {
        // Update existing draft to success
        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'success' // Ubah status dari draft ke success
        };

        console.log('📤 Updating draft to success:', payload);

        response = await fetch(`/api/stock-opname?id=${editingDraft.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Clear edit mode after successful update
          setIsEditMode(false);
          setEditingDraft(null);
          
          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);
          
          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");
          
          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);
          
          // Fetch draft results again to refresh the data
          fetchDraftResults();
          
          // Fetch SO results to get updated data
          fetchSOResults();
          
          setSaveProgressStatus("success");
          console.log('✅ Draft updated to success successfully:', result.data);
        } else {
          setSaveProgressStatus("error");
          setSaveProgressError(result.message || "Gagal memperbarui laporan.");
          console.error('❌ Failed to update draft to success:', result);
        }
      } else {
        // Create new success report
        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'success' // Langsung status success
        };

        response = await fetch('/api/stock-opname', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);
          
          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");
          
          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);
          
          // Fetch SO results to get updated data
          fetchSOResults();
          
          setSaveProgressStatus("success");
          console.log('✅ Success report saved successfully:', result.data);
        } else {
          setSaveProgressStatus("error");
          setSaveProgressError(result.message || "Gagal menyimpan laporan.");
          console.error('❌ Failed to save success report:', result);
        }
      }

    } catch (error) {
      console.error('❌ Error saving report:', error);
      setSaveProgressStatus("error");
      setSaveProgressError("Terjadi kesalahan saat menyimpan laporan. Silakan coba lagi.");
    } finally {
      setIsSavingReport(false);
    }
  };

  // Table columns configuration
  const getTableColumns = () => [
    { key: "no", header: "No.", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
    { key: "name", header: "Nama Barang", width: "w-80", type: "readonly" as const },
    { key: "stn", header: "Stn", width: "w-24", type: "readonly" as const, textAlign: "center" as const },
    { key: "qty", header: "Qty", width: "w-40", type: "number" as const, placeholder: "0" },
    { key: "rusak", header: "Rusak", width: "w-40", type: "number" as const, placeholder: "0" },
    { key: "keterangan", header: "Keterangan", width: "w-96", type: "text" as const, placeholder: "Keterangan..." }
  ];

  // Skeleton table component for loading and error states
  const SkeletonTable = ({ rows = 5, categoryTitle = "Loading..." }: { rows?: number; categoryTitle?: string }) => {
    const skeletonData = Array.from({ length: rows }, (_, index) => ({
      no: index + 1,
      name: "",
      stn: "",
      qty: "",
      rusak: "",
      keterangan: "",
      actions: ""
    }));

    return (
      <div className="border rounded-lg p-4 bg-gray-50">
        <div className="h-6 bg-gray-300 rounded w-48 mb-4 animate-pulse"></div>
        <div className="overflow-x-auto">
          <TableStockOpname
            config={{
              columns: [
                ...getTableColumns(),
                {
                  key: "actions",
                  header: "Aksi",
                  width: "w-20",
                  type: "readonly" as const
                }
              ],
              data: skeletonData,
              theme: {
                headerBg: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.bgColor || "bg-gray-100",
                headerText: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700",
                bodyBg: "bg-white",
                bodyText: "text-gray-700",
                border: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.borderColor || "border-gray-300",
                hover: "hover:bg-gray-50"
              },
              loading: false,
              emptyMessage: "Tidak ada item untuk category ini"
            }}
            onCellChange={() => {}} // Disabled during skeleton
            onRowAction={() => {}} // Disabled during skeleton
          />
        </div>
      </div>
    );
  };

  // Check inventory type for skeleton configuration
  const isSmallInventory = ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan"].includes(code.replace(/-/g, "_"));
  const isBigInventory = ["besar_rutin", "besar_khusus"].includes(code.replace(/-/g, "_"));

  // Check if this is bahan baku page and set tab accordingly
  useEffect(() => {
    if (code === "bahan-baku-harian") {
      setActiveTab("harian");
    } else if (code === "bahan-baku-mingguan") {
      setActiveTab("mingguan");
    } else {
      // Reset to default for other pages
      setActiveTab("harian");
    }
  }, [code]);

  // Handle tab change with URL navigation
  const handleTabChange = (tab: "harian" | "mingguan") => {
    if (tab === "mingguan") {
      router.push("/cashier/inventory/laporan/bahan-baku-mingguan");
    } else {
      router.push("/cashier/inventory/laporan/bahan-baku-harian");
    }
  };

  // Fetch special categories for besar_khusus
  useEffect(() => {
    if (code.replace(/-/g, "_") === "besar_khusus") {
      const fetchSpecialCategories = async () => {
        setSpecialCategoriesLoading(true);
        try {
          const response = await fetch("/api/stock-khusus-category");
          const json = await response.json();
          if (response.ok && json.success) {
            setSpecialCategories(json.data || []);
          } else {
            console.warn("Failed to fetch special categories:", json.message);
            setSpecialCategories([]);
          }
        } catch (err) {
          console.error("Error fetching special categories:", err);
          setSpecialCategories([]);
        } finally {
          setSpecialCategoriesLoading(false);
        }
      };

      fetchSpecialCategories();
    }
  }, [code]);

  // Fetch item categories dan items data
  useEffect(() => {
    if (!code) return;

    const apiCode = code.replace(/-/g, "_");

    const fetchItemCategories = async () => {
      setItemCategoriesLoading(true);
      try {
        const response = await fetch(`/api/category-list-tem-so?code=${apiCode}`);
        const json = await response.json();
        
        if (response.ok && json.success && json.hasRequiredItems) {
          setItemCategories(json.data || []);
          
          // Setelah dapat categories, fetch items data
          if (json.data && json.data.length > 0) {
            const categoryIds = json.data.map((cat: any) => cat.id).join(',');
            await fetchItemsData(apiCode, categoryIds);
          } else {
            setItemsData(null);
          }
        } else {
          console.warn("No required items found for this SO type");
          setItemCategories([]);
          setItemsData(null);
        }
      } catch (err) {
        console.error("Error fetching item categories:", err);
        setItemCategories([]);
        setItemsData(null);
      } finally {
        setItemCategoriesLoading(false);
      }
    };

    const fetchItemsData = async (soCode: string, categoryIds: string) => {
      setItemsLoading(true);
      try {
        const response = await fetch(`/api/list-item-so?code=${soCode}&category_ids=${categoryIds}`);
        const json = await response.json();
        
        // Initialize table data dari items response, tapi pertahankan data yang sudah ada
        const apiCode = code.replace(/-/g, "_");
        if (json.success && json.jenis_so && json.jenis_so[apiCode]) {
          const initialTableData: Record<string, any[]> = {};
          
          Object.entries(json.jenis_so[apiCode]).forEach(([categoryId, items]) => {
            // Cek apakah sudah ada data di localStorage untuk categoryId ini
            const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
            let existingData: any[] = [];
            
            if (savedData) {
              try {
                const parsed = JSON.parse(savedData);
                existingData = parsed.tableData?.[categoryId] || [];
              } catch (error) {
                console.error('Error parsing saved data:', error);
              }
            }
            
            // Jika sudah ada data, merge data yang ada dengan data baru dari API
            if (existingData.length > 0) {
              // Merge existing data with new API data to preserve user inputs
              initialTableData[categoryId] = (items as any[]).map((item, index) => {
                const existingItem = existingData[index];
                
                // Cek apakah item ini ada di complaint data
                const complaint = complaintData.find(c => c.item_id === item.id);
                
                // Auto-fill complaint data jika kolom rusak/keterangan kosong
                let rusakValue = existingItem?.rusak || "";
                let keteranganValue = existingItem?.keterangan || "";
                
                if (complaint && (!rusakValue || rusakValue.trim() === "")) {
                  // Auto-fill kolom Rusak dengan qty_problem dari complaint
                  rusakValue = String(complaint.qty_problem);
                  
                  // Auto-fill kolom Keterangan dengan template pesan jika kosong
                  if (!keteranganValue || keteranganValue.trim() === "") {
                    const complaintDate = new Date().toLocaleDateString('id-ID');
                    keteranganValue = `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${complaintDate}`;
                  }
                  
                  console.log(`🔄 Auto-filled complaint data for existing item ${item.name}:`, {
                    rusak: rusakValue,
                    keterangan: keteranganValue,
                    complaintItemId: complaint.complaint_item_id
                  });
                }
                
                return {
                  no: index + 1,
                  name: item.name,
                  stn: item.unit_name,
                  qty: existingItem?.qty || "",
                  rusak: rusakValue,
                  keterangan: keteranganValue,
                  itemId: item.id,
                  unitId: item.unit_id,
                  complaintItemId: complaint?.complaint_item_id,
                };
              });
            } else {
              // Buat data baru jika belum ada
              initialTableData[categoryId] = (items as any[]).map((item, index) => {
                // Cek apakah item ini ada di complaint data
                const complaint = complaintData.find(c => c.item_id === item.id);
                
                let rusakValue = "";
                let keteranganValue = "";
                
                if (complaint) {
                  // Auto-fill kolom Rusak dengan qty_problem dari complaint
                  rusakValue = String(complaint.qty_problem);
                  
                  // Auto-fill kolom Keterangan dengan template pesan
                  const complaintDate = new Date().toLocaleDateString('id-ID');
                  keteranganValue = `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${complaintDate}`;
                  
                  console.log(`🔄 Auto-filled complaint data for item ${item.name}:`, {
                    rusak: rusakValue,
                    keterangan: keteranganValue,
                    complaintItemId: complaint.complaint_item_id
                  });
                }
                
                return {
                  no: index + 1,
                  name: item.name,
                  stn: item.unit_name,
                  qty: "",
                  rusak: rusakValue,
                  keterangan: keteranganValue,
                  itemId: item.id,
                  unitId: item.unit_id,
                  complaintItemId: complaint?.complaint_item_id,
                };
              });
            }
          });
          
          setTableData(initialTableData);
          setItemsData(json);
        } else {
          console.warn("Failed to fetch items data:", json.message);
          setItemsData(null);
        }
      } catch (err) {
        console.error("Error fetching items data:", err);
        setItemsData(null);
      } finally {
        setItemsLoading(false);
      }
    };

    fetchItemCategories();
  }, [code, complaintData]);

  useEffect(() => {
    if (!code) {
      setError("Code tidak ditemukan");
      setLoading(false);
      return;
    }

    const fetchCategoryData = async () => {
      try {
        // Kembalikan dash ke underscore untuk mencari di API
        const apiCode = code.replace(/-/g, "_");
        
        // Single fetch untuk kedua API
        const [categoryRes, scheduleRes] = await Promise.all([
          fetch("/api/stock-opname-category"),
          fetch(`/api/stock-opname-date?code=${apiCode}`)
        ]);
        
        const [categoryJson, scheduleJson] = await Promise.all([
          categoryRes.json(),
          scheduleRes.json()
        ]);
        
        // Process category data
        if (categoryRes.ok && categoryJson.success && Array.isArray(categoryJson.data)) {
          const category = categoryJson.data.find((cat: any) => cat.code === apiCode);
          
          if (category) {
            setCategoryData(category);
            
            // Set current section untuk inventory page
            const section = `laporan.${apiCode}`;
            setCurrentSection(section);
            setDisplayedSection(category.name);
            setActiveInventoryType(apiCode as any);

            // Process schedule data
            if (scheduleRes.ok && scheduleJson.success) {
              setScheduleDates(scheduleJson.data || []);
              setScheduleMode(scheduleJson.mode || "");
            } else {
              console.warn("Failed to fetch schedule dates:", scheduleJson.message);
              setScheduleDates([]);
              setScheduleMode("");
            }
          } else {
            setError(`Kategori dengan code ${apiCode} tidak ditemukan`);
          }
        } else {
          setError("Gagal mengambil data kategori");
        }
      } catch (err) {
        console.error("Error fetching category data:", err);
        setError("Terjadi kesalahan saat mengambil data");
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryData();
  }, [code, setCurrentSection, setDisplayedSection, setActiveInventoryType]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat data kategori...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Error</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => router.push("/cashier/inventory")}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
          >
            Kembali ke Inventori
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="flex-1 flex flex-col lg:ml-0">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">
                {categoryData?.name || "Stock Opname"}
              </h1>
            </div>
            <div className="text-sm text-gray-500">
              Kode: {categoryData?.code}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs - Dynamic based on master stock opname categories */}
      {masterStockOpnameCategories.length > 1 && (
        <div className="w-full bg-white border-b">
          <div className="px-4 sm:px-6">
            <div className="flex space-x-4">
              {masterStockOpnameCategories.map((category) => {
                let tabName = '';
                let tabValue = '';
                
                // Map frequency ke tab name dan value
                switch (category.default_frequency) {
                  case 'daily':
                    tabName = 'Harian';
                    tabValue = 'harian';
                    break;
                  case 'weekly':
                    tabName = 'Mingguan';
                    tabValue = 'mingguan';
                    break;
                  case 'monthly':
                    tabName = 'Category';
                    tabValue = 'category';
                    break;
                  default:
                    tabName = category.name;
                    tabValue = category.default_frequency;
                }
                
                // Check if this tab is active based on current URL
                const currentUrlCode = (params?.code as string).replace(/-/g, "_");
                const isActive = category.code === currentUrlCode;
                
                return (
                  <button
                    key={category.id}
                    onClick={() => {
                      // Navigate to the specific stock opname category page
                      router.push(`/cashier/inventory/laporan/${category.code.replace(/_/g, "-")}`);
                    }}
                    className={`pt-4 pb-2 px-1 border-b-2 font-semibold text-md ${
                      isActive
                        ? "border-blue-500 text-blue-600"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    } cursor-pointer`}
                  >
                    {tabName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="w-full">
        <div className="bg-white p-6">
          <div className="flex flex-col">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <span className="text-lg sm:text-xl">
                  {inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.icon || "📋"}
                </span>
                <div>
                  <h2 className={`text-lg sm:text-xl font-bold ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700"}`}>
                    {inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Laporan Stock Opname"}
                  </h2>
                </div>
              </div>
            </div>

            <div>
                {/* Garis Pemisah */}
                <hr className="my-2 sm:my-4 border-gray-300" />

                {/* Form Periode untuk Stock Opname Besar */}
                <div className="mb-4 mt-6 flex flex-wrap items-center gap-1 sm:gap-3">
                    <label className="text-sm sm:text-base font-semibold text-gray-800">
                    Periode Tanggal:
                    </label>

                    {/* Dynamic Date Display from API */}
                    {(() => {
                        let displayText = "";
                        let activeDate: string | null = null;

                        if (loading) {
                            displayText = "Memuat tanggal...";
                        } else if (!scheduleDates || scheduleDates.length === 0) {
                            displayText = "Tidak ada jadwal";
                        } else {
                            // Debug: Log data untuk troubleshooting
                            // console.log("Schedule dates:", scheduleDates);
                            
                            // Get current time
                            const now = new Date();
                            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                            today.setHours(0, 0, 0, 0);
                            
                            // Filter dates that are not in the past (using 'date' field)
                            const futureDates = scheduleDates.filter(dateObj => {
                                if (!dateObj || !dateObj.date) return false;
                                const scheduleDate = new Date(dateObj.date);
                                scheduleDate.setHours(0, 0, 0, 0);
                                return scheduleDate.getTime() >= today.getTime();
                            });

                            // console.log("Future dates:", futureDates);

                            // Find the closest date
                            let closestDate = null;
                            if (futureDates.length > 0) {
                                // Sort future dates to find the closest one
                                futureDates.sort((a, b) => {
                                    const dateA = new Date(a.date);
                                    const dateB = new Date(b.date);
                                    return dateA.getTime() - dateB.getTime();
                                });
                                closestDate = futureDates[0];
                            } else {
                                // If no future dates, use the latest date from all dates
                                const sortedDates = [...scheduleDates].sort((a, b) => {
                                    const dateA = new Date(a.date);
                                    const dateB = new Date(b.date);
                                    return dateB.getTime() - dateA.getTime(); // Sort descending (latest first)
                                });
                                closestDate = sortedDates[0];
                            }

                            // console.log("Closest date selected:", closestDate);

                            if (closestDate && closestDate.date) {
                                activeDate = closestDate.date;
                                const d = new Date(activeDate as string);
                                if (!isNaN(d.getTime())) {
                                    const day = d.getDate();
                                    displayText = String(day).padStart(2, "0");
                                } else {
                                    displayText = activeDate || "Invalid date";
                                }
                            } else {
                                // Fallback: use today's date if no valid dates found
                                const todayDay = now.getDate();
                                displayText = String(todayDay).padStart(2, "0");
                            }
                        }

                        return (
                            <div className="inline-flex px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50">
                                {displayText}
                            </div>
                        );
                    })()}

                    {/* Dynamic Month and Year Display */}
                    {(() => {
                        const now = new Date();
                        const monthNames = [
                            "Januari",
                            "Februari",
                            "Maret",
                            "April",
                            "Mei",
                            "Juni",
                            "Juli",
                            "Agustus",
                            "September",
                            "Oktober",
                            "November",
                            "Desember",
                        ];
                        const monthLabel = monthNames[now.getMonth()];
                        const yearLabel = now.getFullYear();

                        return (
                            <>
                            <div className="px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50 min-w-[110px] text-center">
                                {monthLabel}
                            </div>
                            <div className="px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded w-24 text-center bg-gray-50">
                                {yearLabel}
                            </div>
                            </>
                        );
                    })()}
                </div>

                {/* Keterangan Stock Opname untuk Besar Khusus */}
                {code.replace(/-/g, "_") === "besar_khusus" && (
                    <>
                    {/* Garis Pemisah antara tabel */}
                    <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                    <div className="mb-4">
                        <label className="block text-sm sm:text-base font-semibold mb-2 text-red-700">
                        Keterangan Stock Opname:
                        </label>
                        {specialCategoriesLoading ? (
                        <div className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500">
                            <p className="text-sm text-gray-500">Memuat...</p>
                        </div>
                        ) : (
                        <select
                            className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                            value={selectedSpecialCategory}
                            onChange={(e) => setSelectedSpecialCategory(e.target.value)}
                        >
                            <option value="">Pilih Keterangan</option>
                            {specialCategories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>
                        )}
                    </div>
                    </>
                )}

                {/* Garis Pemisah */}
                <hr className="my-2 sm:my-4 border-gray-300" />

                {/* Dynamic Tables per Category */}
                {itemCategoriesLoading || itemsLoading ? (
                  <div className="space-y-8">
                    {isSmallInventory ? (
                      // Small inventory: 1 table with 5 rows
                      <SkeletonTable rows={5} categoryTitle="Loading..." />
                    ) : (
                      // Big inventory: 2 tables with 5 rows each
                      <>
                        <SkeletonTable rows={5} categoryTitle="Loading Category 1..." />
                        <SkeletonTable rows={5} categoryTitle="Loading Category 2..." />
                      </>
                    )}
                  </div>
                ) : itemCategories.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">Tidak ada item untuk jenis stock opname ini</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {itemCategories.map((category) => (
                      <div key={category.id} className="border rounded-lg p-4 bg-gray-50">
                        <h3 className={`text-lg font-semibold mb-4 ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-800"}`}>
                          {category.name}
                        </h3>
                        
                        {/* Garis Pemisah */}
                        <hr className="my-2 sm:my-4 border-gray-300" />

                        {/* Tombol reset per category */}
                        <div className="mb-4 flex justify-end font-semibold">
                          <button
                            onClick={() => handleCategoryReset(category.id)}
                            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm cursor-pointer"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                              />
                            </svg>
                            Reset Table
                          </button>
                        </div>

                        {/* Garis Pemisah */}
                        <hr className="my-2 sm:my-4 border-gray-300" />
                        
                        <div className="overflow-x-auto">
                          <TableStockOpname
                            config={{
                              columns: [
                                ...getTableColumns(),
                                {
                                  key: "actions",
                                  header: "Aksi",
                                  width: "w-20",
                                  type: "readonly" as const
                                }
                              ],
                              data: tableData[category.id] || [],
                              soData: getSOData(),
                              theme: {
                                headerBg: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.bgColor || "bg-gray-100",
                                headerText: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700",
                                bodyBg: "bg-white",
                                bodyText: "text-gray-700",
                                border: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.borderColor || "border-gray-300",
                                hover: "hover:bg-gray-50"
                              },
                              loading: false,
                              emptyMessage: "Tidak ada item untuk category ini"
                            }}
                            onCellChange={(rowIndex, columnKey, value) => 
                              handleCellChange(category.id, rowIndex, columnKey, value)
                            }
                            onBlur={(rowIndex, columnKey, value) => 
                              handleCellBlur(category.id, rowIndex, columnKey, value)
                            }
                            onRowAction={(rowIndex, action) => 
                              handleRowAction(category.id, rowIndex, action)
                            }
                            complaintData={complaintData}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Garis Pemisah */}
                <hr className="my-2 sm:my-4 border-gray-300" />

                {/* Header untuk Cek tanggal dan mode indicator */}
                <div className="flex items-center justify-between mb-4 sm:mb-6">
                    <div className="flex items-center gap-3">
                        {isEditMode && (
                            <div className="flex items-center gap-2 px-3 py-1 bg-orange-100 text-orange-800 rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                <span className="text-sm font-medium">Mode Edit Draft</span>
                            </div>
                        )}
                        <div className="text-sm text-gray-500">
                            {isEditMode ? `Mengedit draft: ${editingDraft?.report_number || 'N/A'}` : 'Membuat draft baru'}
                        </div>
                    </div>
                </div>

                {/* Catatan */}
                <div className="mt-2 sm:mt-6">
                    <label
                    className={`block text-sm sm:text-base font-semibold mb-2 sm:mb-4 ${
                        inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700"
                    }`}
                    >
                        Catatan:
                    </label>
                    <textarea
                    value={catatan || ""}
                    onChange={(e) => setCatatan(e.target.value)}
                    className={`w-full px-3 py-1 sm:py-2 bg-white border-2 ${
                        code.replace(/-/g, "_") === "besar_rutin"
                        ? "border-orange-300 focus:ring-orange-500"
                        : code.replace(/-/g, "_") === "besar_khusus"
                        ? "border-red-300 focus:ring-red-500"
                        : "border-gray-300 focus:ring-gray-500"
                    } rounded min-h-20 text-gray-700 text-sm sm:text-base focus:outline-none focus:ring-2`}
                    placeholder={`Tulis Catatan Tambahan ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"} di sini`}
                    />
                </div>

                {/* Garis Pemisah */}
                <hr className="my-2 sm:my-4 border-gray-300" />

                <div className="p-3 flex items-center justify-between mt-0 sm:mt-3">
                    <div>
                        <button
                            onClick={handleSaveDraft}
                            disabled={isSavingDraft || (!isEditMode && (isCheckingDraftLimit || draftLimitReached))}
                            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                                isSavingDraft || (!isEditMode && (isCheckingDraftLimit || draftLimitReached))
                                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed border-2 border-gray-400' 
                                    : code.replace(/-/g, "_") === "besar_rutin"
                                    ? 'bg-orange-600 text-white border-2 border-orange-600 hover:bg-orange-700 hover:border-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer'
                                    : code.replace(/-/g, "_") === "besar_khusus"
                                    ? 'bg-red-600 text-white border-2 border-red-600 hover:bg-red-700 hover:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer'
                                    : code.replace(/-/g, "_") === "bahan_baku_harian"
                                    ? 'bg-green-600 text-white border-2 border-green-600 hover:bg-green-700 hover:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer'
                                    : code.replace(/-/g, "_") === "bahan_baku_mingguan"
                                    ? 'bg-emerald-600 text-white border-2 border-emerald-600 hover:bg-emerald-700 hover:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer'
                                    : code.replace(/-/g, "_") === "peralatan"
                                    ? 'bg-blue-600 text-white border-2 border-blue-600 hover:bg-blue-700 hover:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer'
                                    : 'bg-blue-600 text-white border-2 border-blue-600 hover:bg-blue-700 hover:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer'
                            }`}
                        >
                            {isSavingDraft ? 'Menyimpan...' : 
                             isEditMode ? 'Update Draft' : 
                             isCheckingDraftLimit ? 'Mengecek Limit...' : 
                             draftLimitReached ? 'Limit Tercapai' : 'Simpan Draft'}
                        </button>
                        {!isEditMode && draftLimitReached && (
                            <p className="mt-1 text-xs text-yellow-800">
                                Anda sudah menyimpan 3 draft untuk laporan ini. Maksimal 3 draft.
                            </p>
                        )}
                    </div>

                    <div className="flex space-x-2">
                        <button 
                            onClick={handleCancelEdit}
                            className="px-4 py-2 rounded-lg font-semibold text-sm bg-red-500 text-white border-2 border-red-500 hover:bg-red-600 hover:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all cursor-pointer"
                        >
                            Batal
                        </button>
                        <button 
                            onClick={handleSaveReport}
                            disabled={isSavingReport}
                            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                                isSavingReport
                                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed border-2 border-gray-400' 
                                    : 'bg-green-600 text-white border-2 border-green-600 hover:bg-green-700 hover:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer'
                            }`}
                        >
                            {isSavingReport ? 'Menyimpan...' : 'Simpan Laporan'}
                        </button>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </div>

      {/* SODraftResultModal */}
      <SODraftResultModal
        show={showSODraftResultModal}
        onClose={() => setShowSODraftResultModal(false)}
        currentSection={`laporan.${code.replace(/-/g, "_")}`}
        opnameResults={opnameResults}
        draftOpnameResults={draftOpnameResults}
        onDraftDeleted={handleDraftDeleted}
        onDraftEdit={handleEditDraft}
        isEditingDraft={isEditMode}
        editingDraftId={editingDraft?.id || null}
      />
      
      {/* SaveDraftOpnameModal */}
      <SaveDraftOpnameModal
        show={showSaveDraftModal}
        status={saveDraftStatus}
        jenis={inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"}
        error={saveDraftError}
        onClose={() => setShowSaveDraftModal(false)}
      />

      {/* SaveOpnameProgressModal */}
      <SaveOpnameProgressModal
        show={showSaveProgressModal}
        status={saveProgressStatus}
        jenis={inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"}
        error={saveProgressError}
        onClose={() => {
          setShowSaveProgressModal(false);
          // Reset form jika berhasil
          if (saveProgressStatus === "success") {
            // Form sudah di-reset di handleSaveReport
          }
        }}
      />
    </main>
  );
}