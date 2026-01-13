import React from 'react';

interface ReceiptItemProps {
  item: any;
  idx: number;
  itemType: 'normal' | 'promo';
  orderType: 'DINE_IN' | 'TAKE_AWAY';
}

// Reusable Receipt Item Component
export const ReceiptItem: React.FC<ReceiptItemProps> = ({ item, idx, itemType, orderType }) => {
  const isPromo = itemType === 'promo';
  const colorClass = orderType === 'DINE_IN' ? 'green' : 'orange';
  
  if (isPromo) {
    // Promo Item Layout
    return (
      <div key={`${orderType.toLowerCase()}-promo-${idx}`} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0">
        <div className="flex items-center justify-center">
          <div 
            className="font-semibold text-gray-900 text-base"
            title="Nama Produk"
          >
            {item.name}
          </div>
        </div>
        <div className="flex flex-col items-end">
          <div className="flex flex-row justify-center items-center gap-2.5 font-bold text-gray-900 text-base">
            <span 
              className={`bg-${colorClass}-100 text-${colorClass}-800 font-semibold px-2 py-1 rounded text-sm`}
              title="Qty"
            >
              {item.qty || item.quantity}
            </span> 
            <span className='font-semibold'>x</span>
            <div className="flex flex-col items-center mt-1">
              <span 
                className="text-yellow-600 font-semibold text-[16px] mr-2"
                title="Harga Promo"
              >
                {(() => {
                  // Debug: Log semua data yang relevan
                  // console.log('PROMO DEBUG:', {
                  //   item: item,
                  //   promo_price: (item as any)?.promo_price,
                  //   calculatedDiscount: item.calculatedDiscount,
                  //   normalUnitPrice: item.normalUnitPrice,
                  //   menu_promo_item_id: (item as any)?.menu_promo_item_id
                  // });
                  
                  const normalPrice = item.normalUnitPrice || 0;
                  
                  // Logic untuk promo price:
                  // 1. Jika item_type === 'PROMO', gunakan perhitungan dari discount
                  // 2. Jika ada promo_price, gunakan itu
                  // 3. Jika tidak ada, gunakan calculatedDiscount
                  let promoPrice = 0;

                  if ((item as any)?.item_type === 'PROMO') {
                    // Untuk promo items, coba dapatkan promo_price dari menu_promo_item_id
                    const menuPromoItemId = (item as any)?.menu_promo_item_id;
                    
                    if (menuPromoItemId) {
                      // TODO: Fetch actual promo_price from menu_promo_item table using menuPromoItemId
                      // For now, use existing logic with fallback
                      console.log("[SectionItems] PROMO item with menu_promo_item_id:", {
                        name: item.name,
                        menuPromoItemId,
                        normalPrice
                      });
                    }
                    
                    // Gunakan calculatedDiscount jika ada, else hitung dari discount
                    if (item.calculatedDiscount && Number(item.calculatedDiscount) > 0) {
                      // calculatedDiscount seharusnya adalah harga promo per unit
                      promoPrice = Number(item.calculatedDiscount);
                    } else {
                      // Hitung dari total discount
                      const discountPerUnit = Number(item.discount || 0) / Number(item.qty || 1);
                      promoPrice = normalPrice - discountPerUnit;
                    }
                  } else if ((item as any)?.promo_price) {
                    promoPrice = Number((item as any)?.promo_price);
                  } else if (item.calculatedDiscount) {
                    promoPrice = Number(item.calculatedDiscount);
                  }
                  
                  // Pastikan promo price tidak lebih dari normal price
                  if (promoPrice > normalPrice) {
                    promoPrice = normalPrice;
                  }
                  
                  const finalDisplay = Math.abs(promoPrice - normalPrice);
                  return `Rp.${finalDisplay.toLocaleString("id-ID")}`;

                })()}
              </span>
              <span 
                className="text-gray-400 line-through text-[16px]"
                title="Harga Normal"
              >
                Rp.{item.normalUnitPrice ? item.normalUnitPrice.toLocaleString("id-ID") : 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  } else {
    // Normal Item Layout
    return (
      <div key={`${orderType.toLowerCase()}-normal-${idx}`} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0">
        <div className="flex items-center">
          <div 
            className="font-semibold text-gray-900 text-base"
            title="Nama Produk"
          >
            {item.name}
          </div>
        </div>
        <span className="flex flex-row gap-2.5 font-bold text-gray-900 text-base">
          <span 
            className={`bg-${colorClass}-100 text-${colorClass}-800 font-semibold px-2 py-1 rounded text-sm`}
            title="Qty"
          >
            {item.qty || item.quantity}
          </span> 
          <span className='font-semibold'>x</span>
          <span
            className='flex items-start justify-center'
            title="Harga Normal"
          >Rp.{(item.normalUnitPrice || item.actualUnitPrice || 0).toLocaleString("id-ID")}</span>
        </span>
      </div>
    );
  }
};

interface ReceiptSectionProps {
  title: string;
  icon: string;
  items: any[];
  itemType: 'normal' | 'promo';
  orderType: 'DINE_IN' | 'TAKE_AWAY';
  expandedKey: string;
  isExpanded: boolean;
  onToggle: () => void;
}

// Reusable Receipt Section Component (Normal/Promo within Dine In/Take Away)
export const ReceiptSection: React.FC<ReceiptSectionProps> = ({ 
  title, 
  icon, 
  items, 
  itemType, 
  orderType, 
  expandedKey, 
  isExpanded, 
  onToggle 
}) => {
  if (items.length === 0) return null;
  
  const colorClass = orderType === 'DINE_IN' ? 'green' : 'orange';
  const textColorClass = itemType === 'promo' ? colorClass : 'gray';
  
  return (
    <div className={`bg-white rounded-lg p-2 border border-${colorClass}-100`}>
      <div 
        className={`flex items-center p-1 rounded transition-colors ${
          isExpanded
            ? `bg-${colorClass}-50 mb-2`
            : `hover:bg-${colorClass}-50`
        } cursor-pointer`}
        onClick={onToggle}
      >
        <span className="text-lg mr-2">{icon}</span>
        <h6 className={`font-bold text-base text-${textColorClass}-700`}>
          {title}
        </h6>
        <span className={`ml-auto text-${colorClass}-500 transition-transform duration-300 ease-in-out`}
              style={{ transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>
          {isExpanded ? '▼' : '▶'}
        </span>
      </div>
      {isExpanded && (
        <div className="overflow-hidden transition-all duration-300 ease-in-out">
          <div className="space-y-2">
            {items.map((item, idx) => (
              <ReceiptItem 
                key={idx}
                item={item} 
                idx={idx} 
                itemType={itemType}
                orderType={orderType}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface OrderTypeSectionProps {
  title: string;
  icon: string;
  normalItems: any[];
  promoItems: any[];
  orderType: 'DINE_IN' | 'TAKE_AWAY';
  isExpanded: boolean;
  onToggle: () => void;
  expandedTypes: {
    'TAKE_AWAY_NORMAL': boolean;
    'TAKE_AWAY_PROMO': boolean;
    'DINE_IN_NORMAL': boolean;
    'DINE_IN_PROMO': boolean;
  };
  setExpandedTypes: React.Dispatch<React.SetStateAction<{
    'TAKE_AWAY_NORMAL': boolean;
    'TAKE_AWAY_PROMO': boolean;
    'DINE_IN_NORMAL': boolean;
    'DINE_IN_PROMO': boolean;
  }>>;
}

// Reusable Order Type Section Component (Dine In/Take Away)
export const OrderTypeSection: React.FC<OrderTypeSectionProps> = ({
  title,
  icon,
  normalItems,
  promoItems,
  orderType,
  isExpanded,
  onToggle,
  expandedTypes,
  setExpandedTypes
}) => {
  if (normalItems.length === 0 && promoItems.length === 0) return null;
  
  const colorClass = orderType === 'DINE_IN' ? 'green' : 'orange';
  
  return (
    <div className={`bg-gradient-to-r from-${colorClass}-50 to-${colorClass}-100 border-2 border-${colorClass}-200 rounded-xl p-2 shadow-sm`}>
      <div 
        className={`flex items-center p-2 rounded-lg transition-colors ${
          isExpanded 
            ? `bg-${colorClass}-200 mb-2` 
            : `hover:bg-${colorClass}-200`
        } cursor-pointer`}
        onClick={onToggle}
      >
        <span className="text-2xl mr-2">{icon}</span>
        <h5 className={`font-bold text-lg sm:text-xl text-${colorClass}-800`}>
          {title}
        </h5>
        <span className={`ml-auto text-${colorClass}-600 transition-transform duration-300 ease-in-out`}
              style={{ transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>
          {isExpanded ? '▼' : '▶'}
        </span>
      </div>
      
      {isExpanded && (
        <div className="overflow-hidden transition-all duration-300 ease-in-out">
          <div className="space-y-2">
            {/* Normal Items Section */}
            <ReceiptSection
              title="Normal"
              icon="📦"
              items={normalItems}
              itemType="normal"
              orderType={orderType}
              expandedKey={`${orderType}_NORMAL`}
              isExpanded={expandedTypes[`${orderType}_NORMAL`]}
              onToggle={() => setExpandedTypes(prev => ({...prev, [`${orderType}_NORMAL`]: !prev[`${orderType}_NORMAL`]}))}
            />
            
            {/* Promo Items Section */}
            <ReceiptSection
              title="Promo"
              icon="🎉"
              items={promoItems}
              itemType="promo"
              orderType={orderType}
              expandedKey={`${orderType}_PROMO`}
              isExpanded={expandedTypes[`${orderType}_PROMO`]}
              onToggle={() => setExpandedTypes(prev => ({...prev, [`${orderType}_PROMO`]: !prev[`${orderType}_PROMO`]}))}
            />
          </div>
        </div>
      )}
    </div>
  );
};