import styled, { css } from 'styled-components';

export const PageHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
`;

export const PageTitle = styled.h1`
  font-size: 1.75rem;
  font-weight: 700;
  color: #f8fafc;
  display: flex;
  align-items: center;
  gap: 10px;

  svg {
    color: #00d4ff;
  }
`;

export const PageSubtitle = styled.p`
  margin: 4px 0 0;
  font-size: 0.9rem;
  color: #94a3b8;
`;

export const Card = styled.div<{ $glow?: boolean; $padding?: string }>`
  background: linear-gradient(160deg, rgba(19, 28, 49, 0.94) 0%, rgba(11, 17, 32, 0.98) 100%);
  border: 1px solid rgba(59, 130, 246, 0.18);
  border-radius: 14px;
  padding: ${(p) => p.$padding || '20px'};
  transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  ${(p) =>
    p.$glow &&
    css`
      box-shadow: 0 0 28px rgba(37, 99, 235, 0.15);
      border-color: rgba(0, 212, 255, 0.35);
    `}

  &:hover {
    border-color: rgba(59, 130, 246, 0.36);
  }
`;

export const StatCard = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: linear-gradient(90deg, #2563eb, #00d4ff, #8b5cf6);
    opacity: 0.7;
  }
`;

export const StatLabel = styled.span`
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #94a3b8;
  font-weight: 600;
`;

export const StatValue = styled.div<{ $color?: string }>`
  font-family: 'JetBrains Mono', monospace;
  font-size: 1.5rem;
  font-weight: 700;
  color: ${(p) => p.$color || '#f8fafc'};
`;

export const Grid = styled.div<{ $cols?: string; $gap?: string }>`
  display: grid;
  grid-template-columns: ${(p) => p.$cols || 'repeat(auto-fill, minmax(260px, 1fr))'};
  gap: ${(p) => p.$gap || '16px'};
`;

export const Badge = styled.span<{ $variant?: 'blue' | 'cyan' | 'purple' | 'green' | 'red' | 'amber' | 'slate' }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;

  ${(p) => {
    switch (p.$variant) {
      case 'cyan':
        return css`
          background: rgba(0, 212, 255, 0.14);
          color: #00d4ff;
          border: 1px solid rgba(0, 212, 255, 0.35);
        `;
      case 'purple':
        return css`
          background: rgba(139, 92, 246, 0.16);
          color: #c4b5fd;
          border: 1px solid rgba(139, 92, 246, 0.38);
        `;
      case 'green':
        return css`
          background: rgba(16, 185, 129, 0.16);
          color: #34d399;
          border: 1px solid rgba(16, 185, 129, 0.35);
        `;
      case 'red':
        return css`
          background: rgba(244, 63, 94, 0.18);
          color: #fb7185;
          border: 1px solid rgba(244, 63, 94, 0.45);
        `;
      case 'amber':
        return css`
          background: rgba(245, 158, 11, 0.16);
          color: #fbbf24;
          border: 1px solid rgba(245, 158, 11, 0.35);
        `;
      case 'slate':
        return css`
          background: rgba(148, 163, 184, 0.14);
          color: #cbd5e1;
          border: 1px solid rgba(148, 163, 184, 0.25);
        `;
      default:
        return css`
          background: rgba(37, 99, 235, 0.18);
          color: #60a5fa;
          border: 1px solid rgba(59, 130, 246, 0.38);
        `;
    }
  }}
`;

export const LiveDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f43f5e;
  box-shadow: 0 0 8px #f43f5e;
  animation: pulseLive 1.4s infinite ease-in-out;
  display: inline-block;
`;

export const PrimaryButton = styled.button<{ $full?: boolean; $size?: 'sm' | 'md' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: ${(p) => (p.$full ? '100%' : 'auto')};
  padding: ${(p) => (p.$size === 'sm' ? '7px 14px' : '10px 18px')};
  border-radius: 10px;
  border: 1px solid rgba(0, 212, 255, 0.35);
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
  color: #ffffff;
  font-size: ${(p) => (p.$size === 'sm' ? '0.82rem' : '0.9rem')};
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover:not(:disabled) {
    filter: brightness(1.12);
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(37, 99, 235, 0.35);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const SecondaryButton = styled.button<{ $active?: boolean; $size?: 'sm' | 'md' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: ${(p) => (p.$size === 'sm' ? '6px 12px' : '9px 15px')};
  border-radius: 10px;
  border: 1px solid ${(p) => (p.$active ? 'rgba(0, 212, 255, 0.55)' : 'rgba(59, 130, 246, 0.22)')};
  background: ${(p) => (p.$active ? 'rgba(37, 99, 235, 0.28)' : 'rgba(15, 23, 42, 0.85)')};
  color: ${(p) => (p.$active ? '#00d4ff' : '#cbd5e1')};
  font-size: ${(p) => (p.$size === 'sm' ? '0.8rem' : '0.88rem')};
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover:not(:disabled) {
    border-color: rgba(0, 212, 255, 0.5);
    color: #ffffff;
    background: rgba(37, 99, 235, 0.2);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const OddsButton = styled.button<{ $selected?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.18s ease;
  text-align: left;
  width: 100%;

  border: 1px solid ${(p) => (p.$selected ? '#00d4ff' : 'rgba(59, 130, 246, 0.24)')};
  background: ${(p) =>
    p.$selected
      ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.42), rgba(139, 92, 246, 0.35))'
      : 'rgba(10, 15, 30, 0.82)'};
  color: ${(p) => (p.$selected ? '#ffffff' : '#e2e8f0')};
  box-shadow: ${(p) => (p.$selected ? '0 0 16px rgba(0, 212, 255, 0.28)' : 'none')};

  &:hover:not(:disabled) {
    border-color: #00d4ff;
    background: rgba(37, 99, 235, 0.25);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .sel-label {
    font-size: 0.83rem;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sel-odds {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.88rem;
    font-weight: 700;
    color: ${(p) => (p.$selected ? '#00d4ff' : '#38bdf8')};
    flex-shrink: 0;
  }
`;

export const Input = styled.input`
  width: 100%;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid rgba(59, 130, 246, 0.25);
  background: rgba(6, 9, 19, 0.85);
  color: #f8fafc;
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.2s ease;

  &:focus {
    border-color: #00d4ff;
    box-shadow: 0 0 0 3px rgba(0, 212, 255, 0.12);
  }
`;

export const Select = styled.select`
  width: 100%;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid rgba(59, 130, 246, 0.25);
  background: #0a0f1e;
  color: #f8fafc;
  font-size: 0.9rem;
  outline: none;

  &:focus {
    border-color: #00d4ff;
  }
`;

export const TableWrapper = styled.div`
  width: 100%;
  overflow-x: auto;
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;

  th {
    text-align: left;
    padding: 11px 14px;
    font-size: 0.74rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #94a3b8;
    border-bottom: 1px solid rgba(59, 130, 246, 0.18);
    background: rgba(10, 15, 30, 0.6);
  }

  td {
    padding: 12px 14px;
    border-bottom: 1px solid rgba(30, 41, 59, 0.65);
    color: #e2e8f0;
  }

  tr:hover td {
    background: rgba(37, 99, 235, 0.08);
  }
`;

export const TabBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
`;

export const NoticeBanner = styled.div<{ $variant?: 'info' | 'success' | 'error' | 'warning' }>`
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 0.86rem;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;

  ${(p) => {
    switch (p.$variant) {
      case 'success':
        return css`
          background: rgba(16, 185, 129, 0.14);
          border: 1px solid rgba(16, 185, 129, 0.35);
          color: #6ee7b7;
        `;
      case 'error':
        return css`
          background: rgba(239, 68, 68, 0.15);
          border: 1px solid rgba(239, 68, 68, 0.38);
          color: #fca5a5;
        `;
      case 'warning':
        return css`
          background: rgba(245, 158, 11, 0.15);
          border: 1px solid rgba(245, 158, 11, 0.38);
          color: #fde68a;
        `;
      default:
        return css`
          background: rgba(37, 99, 235, 0.14);
          border: 1px solid rgba(59, 130, 246, 0.32);
          color: #93c5fd;
        `;
    }
  }}
`;
