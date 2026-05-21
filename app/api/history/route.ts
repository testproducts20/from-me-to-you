import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

export async function GET() {
  const { data, error } = await supabaseServer
    .from('generations')
    .select('id, child_name, gender, input_data, generated_text, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'שגיאה בטעינת ההיסטוריה' }, { status: 500 });
  }

  return NextResponse.json(data);
}
