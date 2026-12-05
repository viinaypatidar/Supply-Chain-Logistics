import React from 'react';

export default function KpiCard({
  label,
  value,
  subtext,
  badgeText,
  badgeTone = 'info',
  icon: Icon,
  iconTone = 'blue'
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-header">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className={`kpi-icon-box ${iconTone}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-footer">
        <span>{subtext}</span>
        {badgeText && <span className={`badge badge-${badgeTone}`}>{badgeText}</span>}
      </div>
    </div>
  );
}
