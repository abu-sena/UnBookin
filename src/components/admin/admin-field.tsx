import { Label } from '@/components/ui/label';

type AdminFieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
};

/** Small labelled field wrapper shared by the admin forms. */
export function AdminField({ label, htmlFor, hint, children }: AdminFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-caption text-text-muted">{hint}</p> : null}
    </div>
  );
}
