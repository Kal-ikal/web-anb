import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { email, password, fullName, position, department, role, join_date, phone } = await req.json();

    if (!email || !password || !fullName || !position || !department) {
        throw new Error("Semua field (email, password, nama, posisi, departemen) wajib diisi.");
    }

    const { data: { user }, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: { full_name: fullName } 
    });

    if (authError) throw new Error(`Gagal membuat akun: ${authError.message}`);
    if (!user) throw new Error("Gagal membuat user, tidak ada data user yang dikembalikan.");

    const { error: profileError } = await supabaseAdmin
      .from('employees')
      .update({
        full_name: fullName, 
        position: position,
        department: department,
        role: role || 'karyawan',
        join_date: join_date,
        phone_number: phone
      })
      .eq('user_id', user.id); // Cari profil berdasarkan user_id yang baru dibuat
      
    if (profileError) {
      // Jika gagal update, hapus user yang sudah terlanjur dibuat
      await supabaseAdmin.auth.admin.deleteUser(user.id);
      throw new Error(`Gagal memperbarui profil: ${profileError.message}`);
    }
    
    return new Response(JSON.stringify({ message: 'Karyawan dan akun berhasil dibuat' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
