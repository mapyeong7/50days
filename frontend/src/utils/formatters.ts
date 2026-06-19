export const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const deviationFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatNumber(value: number) {
  return numberFormatter.format(value);
}

export function formatDeviation(value: number) {
  return deviationFormatter.format(value);
}

export function formatSigned(value: number, digits = 2) {
  const formatted = value.toLocaleString("ko-KR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return value > 0 ? `+${formatted}` : formatted;
}

export function getTrendClass(value: number) {
  if (value > 0) {
    return "text-red-600";
  }
  if (value < 0) {
    return "text-blue-600";
  }
  return "text-gray-500";
}
