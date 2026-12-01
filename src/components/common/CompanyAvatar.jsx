import { useState } from 'react';
import { getCompanyColorClass, getCompanyInitials } from '../../utils/helpers';

export default function CompanyAvatar({ name, logoUrl, size = 'md' }) {
  const [imgError, setImgError] = useState(false);

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs rounded-lg',
    md: 'w-10 h-10 text-sm rounded-xl',
    lg: 'w-12 h-12 text-base rounded-2xl',
  }[size] || 'w-10 h-10 text-sm rounded-xl';

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        onError={() => setImgError(true)}
        className={`${sizeClasses} object-contain bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses} ${getCompanyColorClass(
        name
      )} font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {getCompanyInitials(name)}
    </div>
  );
}

