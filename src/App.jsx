import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import RequireAdminAuth from './components/RequireAdminAuth';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CardsPage from './pages/CardsPage';
import BenefitsPage from './pages/BenefitsPage';
import BenefitPartnerPage from './pages/BenefitPartnerPage';
import CommunityPage from './pages/CommunityPage';
import ForumThreadPage from './pages/ForumThreadPage';
import PersonalPage from './pages/PersonalPage';
import AdminPage from './pages/AdminPage';
import AdminLoginPage from './pages/AdminLoginPage';
import BeitNaamanPage from './pages/BeitNaamanPage';
import BenBaitPage from './pages/BenBaitPage';
import CardBenefitsPage from './pages/CardBenefitsPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderConfirmationPage from './pages/OrderConfirmationPage';
import BusinessJoinPage from './pages/BusinessJoinPage';
import FaqPage from './pages/FaqPage';
import ContactPage from './pages/ContactPage';

function App() {
  return (
    <AuthProvider>
      <AdminAuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/cards" element={<CardsPage />} />
              <Route path="/checkout/:orderId" element={<CheckoutPage />} />
              <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
              <Route path="/cards/:cardId/benefits" element={<CardBenefitsPage />} />
              <Route path="/benefits" element={<BenefitsPage />} />
              <Route path="/business-join" element={<BusinessJoinPage />} />
              <Route path="/benefits/:businessId" element={<BenefitPartnerPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/community/forum/:threadId" element={<ForumThreadPage />} />
              <Route path="/admin" element={<RequireAdminAuth><AdminPage /></RequireAdminAuth>} />
              <Route path="/personal" element={<PersonalPage />} />
              <Route path="/beit-naaman" element={<BeitNaamanPage />} />
              <Route path="/ben-bait" element={<BenBaitPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AdminAuthProvider>
    </AuthProvider>
  );
}

export default App;

