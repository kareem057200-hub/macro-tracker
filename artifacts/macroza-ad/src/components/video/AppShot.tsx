interface AppShotProps {
  src: string;
  alt: string;
  className?: string;
}

export function AppShot({ src, alt, className = '' }: AppShotProps) {
  return (
    <div className={`ui-shot ${className}`}>
      <img src={`${import.meta.env.BASE_URL}images/${src}`} alt={alt} />
      <span className="demo-stamp">عرض توضيحي · بيانات تجريبية</span>
    </div>
  );
}
