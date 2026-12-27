import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthProvider";
import { CartProvider } from "./contexts/CartProvider";
import { ShopSearchProvider } from "./contexts/ShopSearchProvider";
import { ProtectedRoute } from "./components/ProtectedRoute";
import WelcomePage from "./pages/WelcomePage";
import NotFound from "./pages/NotFound";
import ProductPage from "./pages/ProductDetails";
import Help from "./pages/Help";
import About from "./pages/About";
import Order from "./pages/Order";
import Layout from "./components/Layout";

const SignIn = lazy(() => import("./pages/SignIn"));
const Admin = lazy(() => import("./pages/Admin"));

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <ShopSearchProvider>
          <BrowserRouter>
            <Suspense fallback={null}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<WelcomePage />} />
                  <Route path="/products/:id" element={<ProductPage />} />
                  <Route path="/help" element={<Help />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/order/:step?" element={<Order />} />
                </Route>
                <Route path="/signin" element={<SignIn />} />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <Admin />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ShopSearchProvider>
      </CartProvider>
    </AuthProvider>
  );
}
