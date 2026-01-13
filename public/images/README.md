# Images Folder Structure

Folder ini berisi semua gambar yang digunakan dalam aplikasi Le kasira - POS.

## Struktur Folder

```
public/images/
├── icons/           # Icon-icon aplikasi (PNG, SVG)
├── logos/           # Logo perusahaan dan brand
├── products/        # Gambar produk dan barang
├── users/           # Foto profil pengguna dan avatar
├── backgrounds/     # Background images dan patterns
└── ui/             # UI elements, buttons, cards, dll
```

## Cara Menggunakan

### 1. Import Gambar di Komponen
```jsx
import Image from 'next/image'

// Menggunakan gambar dari public/images
<Image 
  src="/images/products/product-1.jpg" 
  alt="Product Name"
  width={300}
  height={200}
/>
```

### 2. Menggunakan di CSS
```css
.hero-section {
  background-image: url('/images/backgrounds/hero-bg.jpg');
}
```

### 3. Menggunakan di HTML
```html
<img src="/images/logos/company-logo.png" alt="Company Logo" />
```

## Best Practices

1. **Format Gambar**:
   - Gunakan WebP untuk performa terbaik
   - PNG untuk gambar dengan transparansi
   - JPG untuk foto
   - SVG untuk icon dan logo

2. **Naming Convention**:
   - Gunakan kebab-case: `product-image-1.jpg`
   - Hindari spasi dan karakter khusus
   - Gunakan nama yang deskriptif

3. **Optimasi**:
   - Compress gambar sebelum upload
   - Gunakan ukuran yang sesuai kebutuhan
   - Next.js akan otomatis optimize gambar

4. **Responsive Images**:
   - Siapkan versi mobile dan desktop
   - Gunakan Next.js Image component untuk responsive

## Contoh Struktur File

```
public/images/
├── icons/
│   ├── menu.svg
│   ├── search.svg
│   └── notification.svg
├── logos/
│   ├── company-logo.png
│   ├── company-logo-white.png
│   └── favicon.ico
├── products/
│   ├── product-1.jpg
│   ├── product-2.jpg
│   └── category-banner.jpg
├── users/
│   ├── default-avatar.png
│   ├── admin-avatar.jpg
│   └── customer-avatar.jpg
├── backgrounds/
│   ├── hero-bg.jpg
│   ├── login-bg.jpg
│   └── pattern.svg
└── ui/
    ├── button-primary.png
    ├── card-shadow.png
    └── loading-spinner.gif
```
