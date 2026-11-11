<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $password = Hash::make('password123');
        $now = now();

        $users = [
            ['first_name' => 'Super', 'last_name' => 'Admin', 'middle_name' => 'A', 'suffix' => null, 'email' => 'admin@smartenroll.com', 'contact_number' => '09123456789', 'birthday' => '1990-01-01', 'gender' => 'Male', 'role' => 'admin', 'status' => 'active', 'password' => $password, 'email_verified_at' => $now],
            ['first_name' => 'Department', 'last_name' => 'Head', 'middle_name' => 'B', 'suffix' => null, 'email' => 'head@smartenroll.com', 'contact_number' => '09112233445', 'birthday' => '1992-02-02', 'gender' => 'Female', 'role' => 'head', 'status' => 'active', 'password' => $password, 'email_verified_at' => $now],
            ['first_name' => 'Registrar', 'last_name' => 'Staff', 'middle_name' => 'C', 'suffix' => null, 'email' => 'staff@smartenroll.com', 'contact_number' => '09987654321', 'birthday' => '1995-05-05', 'gender' => 'Female', 'role' => 'staff', 'status' => 'active', 'password' => $password, 'email_verified_at' => $now],
            ['first_name' => 'Juan', 'last_name' => 'Dela Cruz', 'middle_name' => 'P.', 'suffix' => null, 'email' => 'juan.delacruz@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09123456789', 'birthday' => '1995-05-15', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => $now],
            ['first_name' => 'Maria', 'last_name' => 'Clara', 'middle_name' => 'S.', 'suffix' => null, 'email' => 'maria.clara@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09876543210', 'birthday' => '1990-10-20', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Pedro', 'last_name' => 'Penduko', 'middle_name' => null, 'suffix' => 'Jr', 'email' => 'pedro.jr@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09111111111', 'birthday' => '1998-01-12', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Ana', 'last_name' => 'Reyes', 'middle_name' => 'L.', 'suffix' => null, 'email' => 'ana.reyes@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09222222222', 'birthday' => '2000-12-05', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Jose', 'last_name' => 'Rizal', 'middle_name' => 'P.', 'suffix' => null, 'email' => 'jose.rizal@example.com', 'role' => 'admin', 'status' => 'active', 'contact_number' => '09333333333', 'birthday' => '1985-06-19', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Andres', 'last_name' => 'Bonifacio', 'middle_name' => null, 'suffix' => null, 'email' => 'andres.b@example.com', 'role' => 'head', 'status' => 'inactive', 'contact_number' => '09444444444', 'birthday' => '1988-11-30', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Gabriela', 'last_name' => 'Silang', 'middle_name' => 'M.', 'suffix' => null, 'email' => 'gabriela.s@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09555555555', 'birthday' => '1993-03-19', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Emilio', 'last_name' => 'Aguinaldo', 'middle_name' => null, 'suffix' => 'Sr', 'email' => 'emilio.sr@example.com', 'role' => 'admin', 'status' => 'active', 'contact_number' => '09666666666', 'birthday' => '1980-03-22', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Apolinario', 'last_name' => 'Mabini', 'middle_name' => null, 'suffix' => null, 'email' => 'apolinario.m@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09777777777', 'birthday' => '1991-07-23', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Melchora', 'last_name' => 'Aquino', 'middle_name' => null, 'suffix' => null, 'email' => 'tandang.sora@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09888888888', 'birthday' => '1975-01-06', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Lapu', 'last_name' => 'Lapu', 'middle_name' => null, 'suffix' => null, 'email' => 'lapu.lapu@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09121212121', 'birthday' => '1982-04-27', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Gregorio', 'last_name' => 'Del Pilar', 'middle_name' => 'H.', 'suffix' => null, 'email' => 'gregorio.d@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09232323232', 'birthday' => '1996-11-14', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Emilio', 'last_name' => 'Jacinto', 'middle_name' => null, 'suffix' => null, 'email' => 'emilio.j@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09343434343', 'birthday' => '1989-12-15', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Antonio', 'last_name' => 'Luna', 'middle_name' => 'N.', 'suffix' => null, 'email' => 'antonio.luna@example.com', 'role' => 'admin', 'status' => 'inactive', 'contact_number' => '09454545454', 'birthday' => '1984-10-29', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Diego', 'last_name' => 'Silang', 'middle_name' => null, 'suffix' => null, 'email' => 'diego.s@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09565656565', 'birthday' => '1992-12-16', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Macario', 'last_name' => 'Sakay', 'middle_name' => null, 'suffix' => null, 'email' => 'macario.s@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09676767676', 'birthday' => '1979-01-09', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Teresa', 'last_name' => 'Magbanua', 'middle_name' => null, 'suffix' => null, 'email' => 'teresa.m@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09787878787', 'birthday' => '1986-10-13', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Marcelo', 'last_name' => 'Del Pilar', 'middle_name' => 'H.', 'suffix' => null, 'email' => 'marcelo.d@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09898989898', 'birthday' => '1990-08-30', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Juan', 'last_name' => 'Luna', 'middle_name' => 'N.', 'suffix' => null, 'email' => 'juan.luna@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09101010101', 'birthday' => '1981-10-23', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Miguel', 'last_name' => 'Malvar', 'middle_name' => null, 'suffix' => null, 'email' => 'miguel.m@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09212121212', 'birthday' => '1983-09-27', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Gomburza', 'last_name' => 'Martyrs', 'middle_name' => null, 'suffix' => null, 'email' => 'gomburza@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09323232323', 'birthday' => '1994-02-17', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Jose', 'last_name' => 'Abad Santos', 'middle_name' => null, 'suffix' => null, 'email' => 'jose.a@example.com', 'role' => 'admin', 'status' => 'inactive', 'contact_number' => '09434343434', 'birthday' => '1976-02-19', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Vicente', 'last_name' => 'Lim', 'middle_name' => null, 'suffix' => null, 'email' => 'vicente.l@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09545454545', 'birthday' => '1987-02-24', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Carlos', 'last_name' => 'Romulo', 'middle_name' => 'P.', 'suffix' => null, 'email' => 'carlos.r@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09656565656', 'birthday' => '1999-01-14', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Ramon', 'last_name' => 'Magsaysay', 'middle_name' => null, 'suffix' => null, 'email' => 'ramon.m@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09767676767', 'birthday' => '1985-08-31', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Corazon', 'last_name' => 'Aquino', 'middle_name' => 'C.', 'suffix' => null, 'email' => 'corazon.a@example.com', 'role' => 'admin', 'status' => 'active', 'contact_number' => '09878787878', 'birthday' => '1978-01-25', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Fidel', 'last_name' => 'Ramos', 'middle_name' => 'V.', 'suffix' => null, 'email' => 'fidel.r@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09191919191', 'birthday' => '1980-03-18', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => null],
            ['first_name' => 'Ninoy', 'last_name' => 'Aquino', 'middle_name' => null, 'suffix' => 'Jr', 'email' => 'ninoy.a@example.com', 'role' => 'head', 'status' => 'active', 'contact_number' => '09202020202', 'birthday' => '1982-11-27', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Manny', 'last_name' => 'Pacquiao', 'middle_name' => null, 'suffix' => null, 'email' => 'manny.p@example.com', 'role' => 'staff', 'status' => 'active', 'contact_number' => '09313131313', 'birthday' => '1995-12-17', 'gender' => 'Male', 'password' => $password, 'email_verified_at' => clone $now],
            ['first_name' => 'Lea', 'last_name' => 'Salonga', 'middle_name' => null, 'suffix' => null, 'email' => 'lea.s@example.com', 'role' => 'staff', 'status' => 'inactive', 'contact_number' => '09424242424', 'birthday' => '1998-02-22', 'gender' => 'Female', 'password' => $password, 'email_verified_at' => null],
        ];

        foreach ($users as $user) {
            User::create($user);
        }
    }
}
