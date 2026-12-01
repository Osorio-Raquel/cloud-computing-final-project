import { createGlobalStyle } from 'styled-components';

const GlobalStyles = createGlobalStyle`
  *, *::before, *::after {
    box-sizing: border-box;
  }

  html, body {
    margin: 0;
    padding: 0;
    background-color: #060913;
    background-image:
      radial-gradient(circle at 12% 0%, rgba(37, 99, 235, 0.14), transparent 36%),
      radial-gradient(circle at 88% 10%, rgba(139, 92, 246, 0.12), transparent 34%),
      radial-gradient(circle at 50% 100%, rgba(0, 212, 255, 0.06), transparent 40%);
    background-attachment: fixed;
    color: #F8FAFC;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    -webkit-font-smoothing: antialiased;
    min-height: 100vh;
    overflow-x: hidden;
  }

  h1, h2, h3, h4, h5 {
    font-family: 'Space Grotesk', 'Inter', sans-serif;
    margin: 0;
    letter-spacing: -0.02em;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  button, input, select, textarea {
    font-family: inherit;
  }

  ::-webkit-scrollbar {
    width: 7px;
    height: 7px;
  }
  ::-webkit-scrollbar-track {
    background: #0A0F1E;
  }
  ::-webkit-scrollbar-thumb {
    background: #1E293B;
    border-radius: 999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: #3B82F6;
  }

  @keyframes pulseLive {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.85); }
  }
`;

export default GlobalStyles;
