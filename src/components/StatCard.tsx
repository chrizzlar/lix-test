interface Props {
  label: string;
  value: number | string;
  isLoading?: boolean;
}

export function StatCard({ label, value, isLoading = false }: Props) {
  return (
    <div className={`stat-card${isLoading ? ' stat-card--loading' : ''}`}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
