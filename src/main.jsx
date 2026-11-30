import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeModeProvider } from './context/ThemeModeContext.jsx';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

// The app's wrapper layers, outermost first: React's StrictMode checks, the theme (light, dark or
// the system's setting, with the baseline styles), the sign-in state (AuthProvider, so any page
// can call useAuth()), and the router.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeModeProvider>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </ThemeModeProvider>
  </StrictMode>,
);
