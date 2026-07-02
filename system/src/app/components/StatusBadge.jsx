import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const statusConfig = {
  // Generic
  active: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  inactive: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    dot: 'bg-slate-400'
  },
  pending: {
    bg: 'bg-amber-100',
    text: 'text-amber-700',
    dot: 'bg-amber-500'
  },
  approved: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  rejected: {
    bg: 'bg-red-100',
    text: 'text-red-700',
    dot: 'bg-red-500'
  },
  cancelled: {
    bg: 'bg-red-100',
    text: 'text-red-700',
    dot: 'bg-red-500'
  },
  // Delivery/Logistics
  delivered: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  'in transit': {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    dot: 'bg-blue-500'
  },
  'in-transit': {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    dot: 'bg-blue-500'
  },
  processing: {
    bg: 'bg-purple-100',
    text: 'text-purple-700',
    dot: 'bg-purple-500'
  },
  shipped: {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    dot: 'bg-blue-500'
  },
  'out for delivery': {
    bg: 'bg-cyan-100',
    text: 'text-cyan-700',
    dot: 'bg-cyan-500'
  },
  received: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  ordered: {
    bg: 'bg-indigo-100',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500'
  },
  delayed: {
    bg: 'bg-orange-100',
    text: 'text-orange-700',
    dot: 'bg-orange-500'
  },
  // Financial
  paid: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  unpaid: {
    bg: 'bg-amber-100',
    text: 'text-amber-700',
    dot: 'bg-amber-500'
  },
  overdue: {
    bg: 'bg-red-100',
    text: 'text-red-700',
    dot: 'bg-red-500'
  },
  partial: {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    dot: 'bg-blue-500'
  },
  disbursed: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  // Stock
  'in stock': {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  'low stock': {
    bg: 'bg-amber-100',
    text: 'text-amber-700',
    dot: 'bg-amber-500'
  },
  'out of stock': {
    bg: 'bg-red-100',
    text: 'text-red-700',
    dot: 'bg-red-500'
  },
  // Transaction
  income: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    dot: 'bg-green-500'
  },
  expense: {
    bg: 'bg-red-100',
    text: 'text-red-700',
    dot: 'bg-red-500'
  }
};
export function StatusBadge({
  status,
  variant = 'default'
}) {
  const key = status.toLowerCase();
  const config = statusConfig[key] || {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    dot: 'bg-slate-400'
  };
  const padding = variant === 'sm' ? 'px-2 py-0.5' : 'px-2.5 py-1';
  const fontSize = variant === 'sm' ? '11px' : '12px';
  return /*#__PURE__*/_jsxs("span", {
    className: `inline-flex items-center gap-1.5 ${padding} rounded-full ${config.bg} ${config.text}`,
    style: {
      fontSize,
      fontWeight: 500
    },
    children: [/*#__PURE__*/_jsx("span", {
      className: `w-1.5 h-1.5 rounded-full ${config.dot} flex-shrink-0`
    }), status.charAt(0).toUpperCase() + status.slice(1)]
  });
}