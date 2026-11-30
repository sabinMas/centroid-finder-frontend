import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from './theme.js';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

// The app's wrapper layers, outermost first: React's StrictMode checks, the MUI theme, the
// sign-in state (AuthProvider, so any page can call useAuth()), and the router.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
