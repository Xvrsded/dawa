'use client';

import React, { useState, useEffect } from 'react';

interface PackagingItem {
  id: string;
  name: string;
  image: string;
  required_qty: number;
  selected_qty: number;
  stock_qty: number;
  unit_name: string;
  safety_stock: number;
}

interface PackagingUsedModalProps {
  isVisible: boolean;
  onClose: () => void;
  onConfirm: (data: { packagingItems: PackagingItem[], packagingRequirements: Array<{ item_id: string, quantity: number, name: string }> }) => void;
  productName: string;
  isPromo: boolean;
  productId: string;
  takeAwayQty: number;
}

const PackagingUsedModal: React.FC<PackagingUsedModalProps> = ({
  isVisible,
  onClose,
  onConfirm,
  productName,
  isPromo,
  productId,
  takeAwayQty
}) => {
  const [localPackagingItems, setLocalPackagingItems] = useState<PackagingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [lastConfirmClick, setLastConfirmClick] = useState(0);

  // Fetch packaging items when modal opens
  useEffect(() => {
    if (isVisible && productId) {
      fetchPackagingItems();
    }
  }, [isVisible, productId]);

  const fetchPackagingItems = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/packaging-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId
        })
      });
      const result = await response.json();
      
      if (result.success) {
        const items = result.data.map((item: any) => ({
          id: item.id,
          name: item.name,
          image: item.image,
          required_qty: item.usage_qty || 0, // Keep original required_qty from API
          selected_qty: item.usage_qty || 0,
          stock_qty: item.stock_qty || 0,
          unit_name: item.unit_name || 'pcs',
          safety_stock: item.safety_stock || 0
        }));
        
        // Set default quantities: only first item gets takeAwayQty, others get 0
        if (items.length > 0 && takeAwayQty > 0) {
          // Only first item gets takeAwayQty as default
          items.forEach((item: any, index: number) => {
            if (index === 0) {
              // First item gets takeAwayQty
              item.selected_qty = Math.min(takeAwayQty, item.stock_qty || 0);
            } else {
              // All other items get 0
              item.selected_qty = 0;
            }
          });
        }
        
        setLocalPackagingItems(items);
        
        // Update selectedItems state to match default quantities
        const defaultSelectedItems = new Set<string>();
        items.forEach((item: any) => {
          if (item.selected_qty > 0) {
            defaultSelectedItems.add(item.id);
          }
        });
        setSelectedItems(defaultSelectedItems);
      }
    } catch (error) {
      console.error('Error fetching packaging items:', error);
    } finally {
      setLoading(false);
    }
  };

  // Check if all items are selected and total qty matches takeAwayQty
  const totalSelectedQty = localPackagingItems.reduce((sum, item) => sum + item.selected_qty, 0);
  const limitReached = totalSelectedQty >= takeAwayQty;
  
  // Fix logic: If takeAwayQty is 0, consider it valid if user has selected items
  const allItemsSelected = takeAwayQty === 0 
    ? (totalSelectedQty > 0 && localPackagingItems.some(item => item.selected_qty > 0))  // User has selected at least one item
    : (totalSelectedQty === takeAwayQty && totalSelectedQty > 0);  // Normal case
  
  // // Debug: Log values to understand the issue
  // console.log('DEBUG Packaging Modal:');
  // console.log('  takeAwayQty:', takeAwayQty);
  // console.log('  totalSelectedQty:', totalSelectedQty);
  // console.log('  limitReached:', limitReached);
  // console.log('  allItemsSelected:', allItemsSelected);
  // console.log('  localPackagingItems:', localPackagingItems.map(item => ({
  //   id: item.id,
  //   name: item.name,
  //   selected_qty: item.selected_qty,
  //   stock_qty: item.stock_qty
  // })));

  const handleQtyChange = (itemId: string, qty: number) => {
    // Find the item to get stock limit and current total
    const currentItem = localPackagingItems.find(i => i.id === itemId);
    const currentTotalWithoutThis = localPackagingItems.reduce((sum, item) => 
      item.id === itemId ? sum : sum + item.selected_qty, 0
    );
    
    // Calculate max allowed quantity considering stock and remaining capacity
    const remainingCapacity = takeAwayQty - currentTotalWithoutThis;
    const stockLimit = currentItem?.stock_qty || 0;
    const maxAllowedQty = Math.min(qty, stockLimit, remainingCapacity);
    
    setLocalPackagingItems(prev => 
      prev.map(item => 
        item.id === itemId 
          ? { ...item, selected_qty: Math.max(0, maxAllowedQty) }
          : item
      )
    );
    
    // Update selected items based on quantity
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (maxAllowedQty > 0) {
        newSet.add(itemId);
      } else {
        newSet.delete(itemId);
      }
      return newSet;
    });
  };

  const handleItemClick = (itemId: string) => {
    // Only toggle selection without setting default quantity
    setLocalPackagingItems(prev => 
      prev.map(item => {
        if (item.id === itemId) {
          // If already selected, deselect (set to 0).
          // If not selected, we DO NOT auto-set to 1 because we want user to type or use input.
          // BUT, to make it easier, if user clicks an empty one and there is capacity, maybe set to 1?
          // For now, let's keep the logic simple: Click toggles "active" visual but quantity handling is separate?
          // No, the previous logic was: newQty = item.selected_qty > 0 ? 0 : 0; -> This ALWAYS cleared it.
          
          // New logic: If has quantity, clear it (0). If 0, try to set to 1 (if capacity allows).
          const currentTotal = prev.reduce((sum, i) => i.id === itemId ? sum : sum + i.selected_qty, 0);
          const remaining = takeAwayQty - currentTotal;
          const stock = item.stock_qty;
          
          let newQty = 0;
          if (item.selected_qty > 0) {
            newQty = 0; // Deselect
          } else {
             // Try to select 1 if possible
             if (remaining > 0 && stock > 0) {
               newQty = 1;
             }
          }
          return { ...item, selected_qty: newQty };
        }
        return item;
      })
    );
    
    // Update selected items
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const handleConfirm = () => {
    // Prevent spam clicks - only allow one click every 500ms
    const now = Date.now();
    if (now - lastConfirmClick < 500) {
      return;
    }
    setLastConfirmClick(now);
    
    if (allItemsSelected) {
      // Calculate packaging stock requirements
      const packagingRequirements = localPackagingItems
        .filter(item => item.selected_qty > 0)
        .map(item => ({
          item_id: item.id,
          quantity: item.selected_qty,
          name: item.name
        }));
      
      // Pass both packaging items and requirements to parent
      onConfirm({
        packagingItems: localPackagingItems,
        packagingRequirements: packagingRequirements
      });
      onClose();
    }
  };

  const handleCancel = () => {
    setLocalPackagingItems([]);
    onClose();
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 shrink-0">
          <h2 className="text-xl font-semibold text-gray-900">
            Atur Kemasan dari Pesanan Take Away {productName}
            {isPromo && <span className="ml-2 text-orange-500">Promo</span>}
          </h2>
          <div className="mt-2 text-sm text-gray-600">
            Jumlah Take Away: <span className="font-semibold text-gray-800">{takeAwayQty}</span>
          </div>
        </div>

        {/* Packaging Items Grid - Scrollable */}
        <div className="flex-1 p-6 overflow-y-auto">
          {loading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-gray-600">Memuat Data kemasan...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-6 min-h-0">
              {localPackagingItems.map((item) => {
                const isDisabled = limitReached && item.selected_qty === 0;
                const currentTotalWithoutThis = localPackagingItems.reduce((sum, i) => 
                  i.id === item.id ? sum : sum + i.selected_qty, 0
                );
                const remainingCapacity = takeAwayQty - currentTotalWithoutThis;
                
                return (
                <div 
                  key={item.id} 
                  className={`border rounded-lg p-4 flex flex-col h-full transition-all ${
                    selectedItems.has(item.id) 
                      ? 'border-blue-500 bg-blue-50' 
                      : isDisabled
                        ? 'border-gray-200 bg-gray-100 cursor-not-allowed opacity-60'
                        : 'border-gray-200 hover:border-gray-300 cursor-pointer'
                  }`}
                  onClick={() => !isDisabled && handleItemClick(item.id)}
                >
                  {/* Image */}
                  <div className="w-full h-32 mb-4 flex items-center justify-center bg-gray-50 rounded shrink-0">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-gray-300 rounded flex items-center justify-center">
                        <span className="text-gray-500 text-xs">No Image</span>
                      </div>
                    )}
                  </div>

                  {/* Name */}
                  <div className="text-sm font-medium text-gray-900 mb-2 text-center">
                    {item.name}
                  </div>

                  {/* Stock Info */}
                  <div className={`text-xs text-center mb-2 ${item.stock_qty <= 0 ? 'text-red-600 font-bold' : 'text-gray-500'}`}>
                    {item.stock_qty <= 0 ? 'Stok Habis' : `Sisa: ${item.stock_qty} ${item.unit_name}`}
                  </div>

                  {/* Debug Info (Temporary) */}
                  <div className="text-[10px] text-gray-400 text-center mb-1 hidden">
                    Sel: {item.selected_qty}, Lat: {limitReached ? 'Yes' : 'No'}
                  </div>

                  {/* Quantity Input */}
                  <div className="space-y-2 mt-auto">
                    <label className="block text-xs text-gray-600 text-center">
                      Pilih Jumlah Penggunaan:
                    </label>
                    {isDisabled ? (
                      <div className="w-full px-3 py-2 border border-gray-300 rounded-md text-center bg-gray-100 text-gray-500">
                        Batas Jumlah sudah tercapai
                      </div>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        max={Math.min(item.stock_qty, remainingCapacity)}
                        value={item.selected_qty}
                        onChange={(e) => handleQtyChange(item.id, parseInt(e.target.value) || 0)}
                        onClick={(e) => e.stopPropagation()} // Prevent card click when input is clicked
                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-center text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    )}
                    <div className="text-xs text-gray-500 text-center">
                      Diperlukan: {Math.max(0, takeAwayQty - totalSelectedQty)} {item.unit_name}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex justify-end gap-3 shrink-0">
          <button
            onClick={handleCancel}
            className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Kembali
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || !allItemsSelected}
            className={`px-6 py-2 rounded-md transition-colors ${
              allItemsSelected && !loading
                ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer' 
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            Konfirmasi
          </button>
        </div>
      </div>
    </div>
  );
};

export default PackagingUsedModal;