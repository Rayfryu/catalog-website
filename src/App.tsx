import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { STORE_CONFIG } from '@/src/config/store';
import { CatalogPage } from '@/src/pages/CatalogPage';
import { NotFoundPage } from '@/src/pages/NotFoundPage';
import { ProductDetailPage } from '@/src/pages/ProductDetailPage';
import { AdminDashboardPage } from '@/src/pages/admin/AdminDashboardPage';
import { AdminLoginPage } from '@/src/pages/admin/AdminLoginPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/produk/:slug" element={<ProductDetailPage />} />
        <Route path={`/${STORE_CONFIG.adminPath}`} element={<AdminLoginPage />} />
        <Route path={`/${STORE_CONFIG.adminPath}/dashboard`} element={<AdminDashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
