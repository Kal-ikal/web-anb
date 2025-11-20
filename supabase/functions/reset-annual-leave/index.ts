// supabase/functions/reset-annual-leave/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

Deno.serve(async (req: { method: string }) => {
  // 1. Tangani preflight request (CORS)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 2. Buat Admin Client (Wajib untuk bypass RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const newYear = new Date().getFullYear();
    console.log(`🚀 Memulai reset cuti tahunan untuk tahun ${newYear}...`);

    // 3. Ambil semua data karyawan
    const { data: employees, error: empError } = await supabaseAdmin
      .from('employees')
      .select('id, join_date, created_at');

    if (empError) throw empError;

    // 4. Siapkan data saldo baru
    const balancesToInsert = employees.map((emp: { join_date: any; created_at: any; id: any }) => {
      const joinDate = new Date(emp.join_date || emp.created_at);
      const serviceYear = newYear - joinDate.getFullYear();
      
      // Logika yang sama dengan di konversi.tsx
      const leaveAllocation = serviceYear >= 5 ? 18 : 12;

      return {
        employee_id: emp.id,
        year: newYear,
        total_allocation: leaveAllocation,
        used_leave: 0 
      };
    });

    const { error: insertError } = await supabaseAdmin
      .from('leave_balances')
      .insert(balancesToInsert);

    if (insertError) throw insertError;

    console.log(`✅ Berhasil mereset saldo cuti untuk ${balancesToInsert.length} karyawan.`);

    // 6. Kembalikan respons sukses
    return new Response(
      JSON.stringify({ message: `Berhasil mereset saldo untuk ${balancesToInsert.length} karyawan.` }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    const errorMessage = (error instanceof Error) ? error.message : 'Unknown error occurred';

    console.error('Error:', errorMessage);
  return new Response(
    JSON.stringify({ error: errorMessage }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    }
  )
  }
})