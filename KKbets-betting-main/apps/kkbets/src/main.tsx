import { StrictMode } from 'react';
import * as ReactDOM from 'react-dom/client';
import { ThemeProvider } from 'styled-components';
import { createStore, combineReducers } from 'redux';
import { composeWithDevTools } from 'redux-devtools-extension';
import { Provider } from 'react-redux';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';

import couponReducer from './app/store/reducers/coupon';
import { betSlipReducer } from './app/store/betSlipSlice';
import App from './app/app';
import { theme } from './app/utilities/theme';

const rootReducer = combineReducers({
  coupon: couponReducer,
  betSlip: betSlipReducer
});

const store = createStore(rootReducer, composeWithDevTools());

const muiTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#00D4FF'
    },
    secondary: {
      main: '#8B5CF6'
    },
    background: {
      default: '#060913',
      paper: '#131C31'
    }
  }
});

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <StrictMode>
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <MuiThemeProvider theme={muiTheme}>
          <App />
        </MuiThemeProvider>
      </ThemeProvider>
    </Provider>
  </StrictMode>
);
