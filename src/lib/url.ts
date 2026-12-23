export function withBase(path: string): string {
  if (!path) return import.meta.env.BASE_URL || '/';
  if (/^https?:\/\//i.test(path) || path.startsWith('mailto:') || path.startsWith('#')) {
    return path;
  }
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}` || '/';
}

export function articleHref(date: string, slug: string): string {
  const [year, month] = date.split('-');
  return withBase(`/read/${year}/${month}/${slug}/`);
}

export function editionHref(date: string): string {
  return withBase(`/edition/${date}/`);
}

export function formatDateCN(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
  }
  if (parts.length === 2) {
    return `${parts[0]}年${Number(parts[1])}月`;
  }
  return dateStr;
}

export function formatDateDots(dateStr: string): string {
  return (dateStr || '').replace(/-/g, '.');
}

export function formatIssueNo(num: number): string {
  return `No. ${String(num).padStart(3, '0')}`;
}
