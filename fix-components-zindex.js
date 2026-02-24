const fs = require('fs');
const glob = require('glob');

const files = [
    'src/app/cashier/components/PackagingUsedModal.tsx',
    'src/app/cashier/components/PrinterWarningModal.tsx',
    'src/app/cashier/components/SaveComplainTransactionProgressModal.tsx',
    'src/app/cashier/components/SaveDraftTransactionModal.tsx',
    'src/app/cashier/components/SavePDFSrtukModal.tsx',
    'src/app/cashier/components/SaveStrukKasirAndCustomer.tsx',
    'src/app/cashier/components/SaveVerifikasiTransactionProgressModal.tsx',
    'src/app/cashier/components/Inventory/WarningReportSO.tsx',
    'src/app/cashier/components/Inventory/SOSelectionModal.tsx',
    'src/app/cashier/components/Inventory/SODraftResultModal.tsx'
];

files.forEach(file => {
    if (fs.existsSync(file)) {
        let code = fs.readFileSync(file, 'utf8');
        code = code.replace(/\bz-50\b|z-60\b|z-70\b|z-80\b|z-90\b/g, 'z-[400]');
        code = code.replace(/z-\[50\]|z-\[60\]|z-\[70\]|z-\[80\]/g, 'z-[400]');
        fs.writeFileSync(file, code);
    }
});
console.log("Updated components z-index");
