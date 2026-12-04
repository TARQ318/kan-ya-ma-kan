import type { BookStatus } from '@/lib/admin/books';

export const STATUS_LABEL: Record<BookStatus, string> = { published: 'منشور', hidden: 'مخفي', draft: 'مسودة' };
