import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await supabaseServer
    .from('examples')
    .delete()
    .eq('id', params.id);

  if (error) {
    return NextResponse.json({ error: 'שגיאה במחיקת הדוגמה' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
