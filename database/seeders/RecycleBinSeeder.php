<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class RecycleBinSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! User::exists()) {
            $this->call(UserSeeder::class);
        }
        if (! Strand::exists()) {
            $this->call(StrandSeeder::class);
        }
        if (! Section::exists()) {
            $this->call(SectionSeeder::class);
        }
        if (! Student::exists()) {
            $this->call(StudentSeeder::class);
        }

        $now = Carbon::now();
        $password = Hash::make('password123');

        $mainAdmin = User::where('email', 'admin@smartenroll.com')->first() ?? User::where('role', 'admin')->first();
        $mainHead = User::where('email', 'head@smartenroll.com')->first() ?? User::where('role', 'head')->first();
        $mainStaff = User::where('email', 'staff@smartenroll.com')->first() ?? User::where('role', 'staff')->first();

        $stem = Strand::where('code', 'STEM')->first() ?? Strand::first();
        $abm = Strand::where('code', 'ABM')->first() ?? Strand::first();
        $humss = Strand::where('code', 'HUMSS')->first() ?? Strand::first();
        $ict = Strand::where('code', 'ICT')->first() ?? Strand::first();
        $activeSection = Section::where('strand_id', $stem->id)->first() ?? Section::first();
        $activeStudents = Student::limit(8)->get();

        $trashedUsers = [
            ['first_name' => 'Ricardo', 'middle_name' => 'M.', 'last_name' => 'Dalisay', 'suffix' => null, 'email' => 'rb.user1@smartenroll.com', 'role' => 'admin', 'gender' => 'Male', 'deleted_at' => $now->copy()->subDays(4)],
            ['first_name' => 'Clarissa', 'middle_name' => 'V.', 'last_name' => 'Mendoza', 'suffix' => null, 'email' => 'rb.user2@smartenroll.com', 'role' => 'admin', 'gender' => 'Female', 'deleted_at' => $now->copy()->subDays(16)],
            ['first_name' => 'Eduardo', 'middle_name' => 'R.', 'last_name' => 'Villanueva', 'suffix' => 'Sr.', 'email' => 'rb.user3@smartenroll.com', 'role' => 'admin', 'gender' => 'Male', 'deleted_at' => $now->copy()->subDays(34)],
            ['first_name' => 'Teresita', 'middle_name' => 'A.', 'last_name' => 'Bautista', 'suffix' => null, 'email' => 'rb.user4@smartenroll.com', 'role' => 'admin', 'gender' => 'Female', 'deleted_at' => $now->copy()->subDays(48)],
            ['first_name' => 'Fernando', 'middle_name' => 'C.', 'last_name' => 'Ocampo', 'suffix' => null, 'email' => 'rb.user5@smartenroll.com', 'role' => 'head', 'gender' => 'Male', 'deleted_at' => $now->copy()->subDays(7)],
            ['first_name' => 'Marisol', 'middle_name' => 'L.', 'last_name' => 'Soriano', 'suffix' => null, 'email' => 'rb.user6@smartenroll.com', 'role' => 'head', 'gender' => 'Female', 'deleted_at' => $now->copy()->subDays(21)],
            ['first_name' => 'Arturo', 'middle_name' => 'P.', 'last_name' => 'Navarro', 'suffix' => 'Jr.', 'email' => 'rb.user7@smartenroll.com', 'role' => 'head', 'gender' => 'Male', 'deleted_at' => $now->copy()->subDays(37)],
            ['first_name' => 'Camille', 'middle_name' => 'D.', 'last_name' => 'Valdez', 'suffix' => null, 'email' => 'rb.user8@smartenroll.com', 'role' => 'staff', 'gender' => 'Female', 'deleted_at' => $now->copy()->subDays(2)],
            ['first_name' => 'Jericho', 'middle_name' => 'G.', 'last_name' => 'Salazar', 'suffix' => null, 'email' => 'rb.user9@smartenroll.com', 'role' => 'staff', 'gender' => 'Male', 'deleted_at' => $now->copy()->subDays(32)],
            ['first_name' => 'Lorraine', 'middle_name' => 'B.', 'last_name' => 'Castillo', 'suffix' => null, 'email' => 'rb.user10@smartenroll.com', 'role' => 'staff', 'gender' => 'Female', 'deleted_at' => $now->copy()->subDays(45)],
        ];

        foreach ($trashedUsers as $idx => $u) {
            $user = User::create([
                'first_name' => $u['first_name'],
                'middle_name' => $u['middle_name'],
                'last_name' => $u['last_name'],
                'suffix' => $u['suffix'],
                'email' => $u['email'],
                'contact_number' => '0917000'.str_pad((string) ($idx + 1001), 4, '0', STR_PAD_LEFT),
                'birthday' => '1993-04-12',
                'gender' => $u['gender'],
                'role' => $u['role'],
                'status' => 'inactive',
                'password' => $password,
                'email_verified_at' => $now->copy()->subDays(90),
            ]);
            $this->markTrashedAt($user, $u['deleted_at']);
        }

        $trashedStrandsData = [
            ['code' => 'TVL-HE', 'description' => 'Technical-Vocational-Livelihood: Home Economics', 'deleted_at' => $now->copy()->subDays(7)],
            ['code' => 'TVL-IA', 'description' => 'Technical-Vocational-Livelihood: Industrial Arts', 'deleted_at' => $now->copy()->subDays(19)],
            ['code' => 'ARTS-DES', 'description' => 'Arts and Design Track', 'deleted_at' => $now->copy()->subDays(33)],
            ['code' => 'SPORTS', 'description' => 'Sports and Athletic Development Track', 'deleted_at' => $now->copy()->subDays(46)],
        ];

        $trashedStrands = [];
        foreach ($trashedStrandsData as $stData) {
            $strand = Strand::create([
                'code' => $stData['code'],
                'description' => $stData['description'],
            ]);
            $this->markTrashedAt($strand, $stData['deleted_at']);
            $trashedStrands[$stData['code']] = $strand;
        }

        $fullSection = Section::create([
            'name' => 'Capacity-Full',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 1,
        ]);

        $this->createStudentWithRelations([
            'student_number' => date('y').'-90000',
            'lrn' => '109299000000',
            'first_name' => 'Paolo',
            'middle_name' => 'E.',
            'last_name' => 'Alvarez',
            'suffix' => null,
            'email' => 'rb.occupant.full@smartenroll.edu.ph',
            'status' => 'enrolled',
            'strand_id' => $stem->id,
            'section_id' => $fullSection->id,
            'grade_level' => '11',
            'with_disk_file' => false,
        ]);

        $trashedSectionsData = [
            ['name' => 'Galileo', 'strand_id' => $stem->id, 'grade_level' => '11', 'capacity' => 40, 'deleted_at' => $now->copy()->subDays(4)],
            ['name' => 'Kepler', 'strand_id' => $abm->id, 'grade_level' => '11', 'capacity' => 40, 'deleted_at' => $now->copy()->subDays(11)],
            ['name' => 'Curie', 'strand_id' => $humss->id, 'grade_level' => '12', 'capacity' => 40, 'deleted_at' => $now->copy()->subDays(23)],
            ['name' => 'Tesla', 'strand_id' => $ict->id, 'grade_level' => '12', 'capacity' => 40, 'deleted_at' => $now->copy()->subDays(31)],
            ['name' => 'Darwin', 'strand_id' => $stem->id, 'grade_level' => '12', 'capacity' => 35, 'deleted_at' => $now->copy()->subDays(39)],
            ['name' => 'Faraday', 'strand_id' => $ict->id, 'grade_level' => '11', 'capacity' => 35, 'deleted_at' => $now->copy()->subDays(52)],
        ];

        $trashedSections = [];
        foreach ($trashedSectionsData as $secData) {
            $section = Section::create([
                'name' => $secData['name'],
                'strand_id' => $secData['strand_id'],
                'grade_level' => $secData['grade_level'],
                'capacity' => $secData['capacity'],
            ]);
            $this->markTrashedAt($section, $secData['deleted_at']);
            $trashedSections[$secData['name']] = $section;
        }

        $trashedSubjectsData = [
            ['code' => 'STEM-RB01', 'description' => 'Introduction to Robotics and Automation', 'grade_level' => '11', 'term' => '1st', 'strand_id' => $stem->id, 'deleted_at' => $now->copy()->subDays(3)],
            ['code' => 'ABM-RB02', 'description' => 'Applied Financial Literacy and Budgeting', 'grade_level' => '11', 'term' => '2nd', 'strand_id' => $abm->id, 'deleted_at' => $now->copy()->subDays(9)],
            ['code' => 'HUMSS-RB03', 'description' => 'Contemporary Philippine Arts and Literature', 'grade_level' => '12', 'term' => '1st', 'strand_id' => $humss->id, 'deleted_at' => $now->copy()->subDays(17)],
            ['code' => 'ICT-RB04', 'description' => 'Web Application Interface Prototyping', 'grade_level' => '12', 'term' => '2nd', 'strand_id' => $ict->id, 'deleted_at' => $now->copy()->subDays(26)],
            ['code' => 'STEM-RB05', 'description' => 'General Chemistry Laboratory Foundations', 'grade_level' => '11', 'term' => '3rd', 'strand_id' => $stem->id, 'deleted_at' => $now->copy()->subDays(31)],
            ['code' => 'ABM-RB06', 'description' => 'Principles of Cooperative Management', 'grade_level' => '12', 'term' => '1st', 'strand_id' => $abm->id, 'deleted_at' => $now->copy()->subDays(36)],
            ['code' => 'HUMSS-RB07', 'description' => 'Community Engagement and Civic Governance', 'grade_level' => '12', 'term' => '3rd', 'strand_id' => $humss->id, 'deleted_at' => $now->copy()->subDays(44)],
            ['code' => 'ICT-RB08', 'description' => 'Local Area Network Diagnostics and Cabling', 'grade_level' => '11', 'term' => '3rd', 'strand_id' => $ict->id, 'deleted_at' => $now->copy()->subDays(55)],
        ];

        foreach ($trashedSubjectsData as $subData) {
            $subject = Subject::create([
                'code' => $subData['code'],
                'description' => $subData['description'],
                'grade_level' => $subData['grade_level'],
                'term' => $subData['term'],
                'strand_id' => $subData['strand_id'],
            ]);
            $this->markTrashedAt($subject, $subData['deleted_at']);
        }

        $trashedStudents = [
            [
                'student_number' => date('y').'-90001',
                'lrn' => '109299000001',
                'first_name' => 'Miguel',
                'middle_name' => 'R.',
                'last_name' => 'Evangelista',
                'suffix' => null,
                'email' => 'rb.student1@smartenroll.edu.ph',
                'status' => 'pending',
                'strand_id' => $stem->id,
                'section_id' => $activeSection->id,
                'grade_level' => $activeSection->grade_level,
                'deleted_at' => $now->copy()->subDays(3),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90002',
                'lrn' => '109299000002',
                'first_name' => 'Kristine',
                'middle_name' => 'A.',
                'last_name' => 'Pangilinan',
                'suffix' => null,
                'email' => 'rb.student2@smartenroll.edu.ph',
                'status' => 'enrolled',
                'strand_id' => $stem->id,
                'section_id' => $fullSection->id,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(6),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90003',
                'lrn' => '109299000003',
                'first_name' => 'Rafael',
                'middle_name' => 'D.',
                'last_name' => 'Tolentino',
                'suffix' => 'Jr.',
                'email' => 'rb.student3@smartenroll.edu.ph',
                'status' => 'enrolled',
                'strand_id' => $stem->id,
                'section_id' => $trashedSections['Galileo']->id,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(10),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90004',
                'lrn' => '109299000004',
                'first_name' => 'Bianca',
                'middle_name' => 'L.',
                'last_name' => 'Corpuz',
                'suffix' => null,
                'email' => 'rb.student4@smartenroll.edu.ph',
                'status' => 'enrolled',
                'strand_id' => $trashedStrands['TVL-HE']->id,
                'section_id' => null,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(14),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90005',
                'lrn' => '109299000005',
                'first_name' => 'Nathaniel',
                'middle_name' => 'C.',
                'last_name' => 'Domingo',
                'suffix' => null,
                'email' => 'rb.student5@smartenroll.edu.ph',
                'status' => 'on hold',
                'strand_id' => $abm->id,
                'section_id' => null,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(18),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90006',
                'lrn' => '109299000006',
                'first_name' => 'Althea',
                'middle_name' => 'M.',
                'last_name' => 'Mercado',
                'suffix' => null,
                'email' => 'rb.student6@smartenroll.edu.ph',
                'status' => 'pending',
                'strand_id' => $humss->id,
                'section_id' => null,
                'grade_level' => '12',
                'deleted_at' => $now->copy()->subDays(24),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90007',
                'lrn' => '109299000007',
                'first_name' => 'Christian',
                'middle_name' => 'F.',
                'last_name' => 'Aguilar',
                'suffix' => null,
                'email' => 'rb.student7@smartenroll.edu.ph',
                'status' => 'pending',
                'strand_id' => $ict->id,
                'section_id' => null,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(29),
                'with_disk_file' => true,
            ],
            [
                'student_number' => date('y').'-90008',
                'lrn' => '109299000008',
                'first_name' => 'Danica',
                'middle_name' => 'S.',
                'last_name' => 'Pascual',
                'suffix' => null,
                'email' => 'rb.student8@smartenroll.edu.ph',
                'status' => 'pending',
                'strand_id' => $stem->id,
                'section_id' => null,
                'grade_level' => '12',
                'deleted_at' => $now->copy()->subDays(30)->subHour(),
                'with_disk_file' => true,
            ],
            [
                'student_number' => date('y').'-90009',
                'lrn' => '109299000009',
                'first_name' => 'Vincent',
                'middle_name' => 'G.',
                'last_name' => 'Santiago',
                'suffix' => 'III',
                'email' => 'rb.student9@smartenroll.edu.ph',
                'status' => 'drop out',
                'strand_id' => $abm->id,
                'section_id' => null,
                'grade_level' => '12',
                'deleted_at' => $now->copy()->subDays(35),
                'with_disk_file' => true,
            ],
            [
                'student_number' => date('y').'-90010',
                'lrn' => '109299000010',
                'first_name' => 'Katrina',
                'middle_name' => 'N.',
                'last_name' => 'Rosales',
                'suffix' => null,
                'email' => 'rb.student10@smartenroll.edu.ph',
                'status' => 'pending',
                'strand_id' => $humss->id,
                'section_id' => null,
                'grade_level' => '11',
                'deleted_at' => $now->copy()->subDays(41),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90011',
                'lrn' => '109299000011',
                'first_name' => 'Lorenzo',
                'middle_name' => 'T.',
                'last_name' => 'Hernandez',
                'suffix' => null,
                'email' => 'rb.student11@smartenroll.edu.ph',
                'status' => 'drop out',
                'strand_id' => $ict->id,
                'section_id' => null,
                'grade_level' => '12',
                'deleted_at' => $now->copy()->subDays(49),
                'with_disk_file' => false,
            ],
            [
                'student_number' => date('y').'-90012',
                'lrn' => '109299000012',
                'first_name' => 'Gabrielle',
                'middle_name' => 'P.',
                'last_name' => 'De Guzman',
                'suffix' => null,
                'email' => 'rb.student12@smartenroll.edu.ph',
                'status' => 'released',
                'strand_id' => $stem->id,
                'section_id' => null,
                'grade_level' => '12',
                'deleted_at' => $now->copy()->subDays(60),
                'with_disk_file' => false,
            ],
        ];

        foreach ($trashedStudents as $s) {
            $student = $this->createStudentWithRelations($s);

            if ($s['with_disk_file']) {
                $folder = "students/{$s['lrn']}";
                Storage::disk('public')->makeDirectory($folder);
                Storage::disk('public')->put(
                    "{$folder}/sample_psa.txt",
                    "Sample student document attachment (LRN: {$s['lrn']})."
                );
            }

            $this->markTrashedAt($student, $s['deleted_at']);
        }

        $trashedRequests = [
            ['type' => 'Good Moral Certificate', 'purpose' => 'College entrance examination requirement', 'status' => 'pending', 'deleted_at' => $now->copy()->subDays(1)],
            ['type' => 'Form 137', 'purpose' => 'Transfer credentials for incoming school', 'status' => 'denied', 'deleted_at' => $now->copy()->subDays(8)],
            ['type' => 'Certificate of Enrollment', 'purpose' => 'Local government scholarship application', 'status' => 'on hold', 'deleted_at' => $now->copy()->subDays(15)],
            ['type' => 'Copy of Grades', 'purpose' => 'Parent and guardian academic review', 'status' => 'pending', 'deleted_at' => $now->copy()->subDays(25)],
            ['type' => 'Transcript of Records', 'purpose' => 'University admission documentary requirement', 'status' => 'released', 'deleted_at' => $now->copy()->subDays(31)],
            ['type' => 'Certificate of Dismissal', 'purpose' => 'Student transfer clearance submission', 'status' => 'denied', 'deleted_at' => $now->copy()->subDays(38)],
            ['type' => 'Certificate of Graduate', 'purpose' => 'Employment background verification', 'status' => 'released', 'deleted_at' => $now->copy()->subDays(47)],
            ['type' => 'Good Moral Certificate', 'purpose' => 'Personal reference copy', 'status' => 'denied', 'deleted_at' => $now->copy()->subDays(58)],
        ];

        foreach ($trashedRequests as $idx => $r) {
            $linkedStudent = $activeStudents->get($idx % max(1, $activeStudents->count()));
            $req = DocumentRequest::create([
                'student_id' => $linkedStudent?->id,
                'user_id' => $mainStaff?->id,
                'type' => $r['type'],
                'purpose' => $r['purpose'],
                'status' => $r['status'],
            ]);
            $this->markTrashedAt($req, $r['deleted_at']);
        }

        $trashedStatuses = [
            ['name' => 'Queue Worker Memory Audit', 'description' => 'Monitoring background email queue memory allocation during peak enrollment.', 'status' => 'processing', 'deleted_at' => $now->copy()->subDays(3)],
            ['name' => 'SMTP Relay Failover Check', 'description' => 'Routine verification of transactional email delivery latency.', 'status' => 'done', 'deleted_at' => $now->copy()->subDays(13)],
            ['name' => 'Storage Symlink Verification', 'description' => 'Confirming public disk permissions for student document uploads.', 'status' => 'done', 'deleted_at' => $now->copy()->subDays(22)],
            ['name' => 'Database Index Maintenance', 'description' => 'Rebuilding composite indexes on student academic and request tables.', 'status' => 'done', 'deleted_at' => $now->copy()->subDays(30)->subHour()],
            ['name' => 'SSL Certificate Renewal Task', 'description' => 'Completed TLS certificate rotation on primary web gateway.', 'status' => 'done', 'deleted_at' => $now->copy()->subDays(42)],
            ['name' => 'Legacy PDF Font Cache Rebuild', 'description' => 'Regenerated DOMPDF font metrics for enrollment masterlist exports.', 'status' => 'done', 'deleted_at' => $now->copy()->subDays(54)],
        ];

        foreach ($trashedStatuses as $st) {
            $status = Status::create([
                'name' => $st['name'],
                'description' => $st['description'],
                'status' => $st['status'],
                'done_at' => $st['status'] === 'done' ? $st['deleted_at']->copy()->subDay() : null,
            ]);
            $this->markTrashedAt($status, $st['deleted_at']);
        }

        $trashedLogs = [
            ['user_id' => $mainAdmin?->id, 'action' => 'bulk_delete', 'description' => 'Bulk deleted archived document request entries', 'deleted_at' => $now->copy()->subDays(2)],
            ['user_id' => $mainHead?->id, 'action' => 'update', 'description' => 'Updated section capacity assignment for Grade 11 STEM', 'deleted_at' => $now->copy()->subDays(12)],
            ['user_id' => $mainStaff?->id, 'action' => 'export_pdf', 'description' => 'Generated Certificate of Registration PDF for student applicant', 'deleted_at' => $now->copy()->subDays(20)],
            ['user_id' => $mainStaff?->id, 'action' => 'login', 'description' => 'Authenticated registrar staff session from office workstation', 'deleted_at' => $now->copy()->subDays(31)],
            ['user_id' => $mainHead?->id, 'action' => 'import_csv', 'description' => 'Imported batch subject curriculum records via CSV', 'deleted_at' => $now->copy()->subDays(43)],
            ['user_id' => $mainAdmin?->id, 'action' => 'export_csv', 'description' => 'Exported monthly audit log archive for compliance review', 'deleted_at' => $now->copy()->subDays(60)],
        ];

        foreach ($trashedLogs as $l) {
            $log = ActivityLog::create([
                'user_id' => $l['user_id'],
                'action' => $l['action'],
                'description' => $l['description'],
                'ip_address' => '127.0.0.1',
            ]);
            $this->markTrashedAt($log, $l['deleted_at']);
        }

        $this->command?->info('RecycleBinSeeder complete: 60 trashed items seeded (Admin: 60 total / 29 prunable | Head & Staff: 44 total / 21 prunable).');
    }

    private function createStudentWithRelations(array $data): Student
    {
        $student = Student::create([
            'student_number' => $data['student_number'],
            'lrn' => $data['lrn'],
            'first_name' => $data['first_name'],
            'middle_name' => $data['middle_name'] ?? null,
            'last_name' => $data['last_name'],
            'suffix' => $data['suffix'] ?? null,
            'email' => $data['email'],
            'contact_number' => '09180000001',
            'status' => $data['status'],
            'previous_status' => null,
            'released_by' => null,
            'released_at' => null,
        ]);

        $student->profile()->create([
            'date_of_birth' => '2009-05-15',
            'gender' => 'Male',
            'place_of_birth' => 'Antipolo City',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Roman Catholic',
            'home_address' => '123 Rizal St., Brgy. San Jose, Antipolo City',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $data['strand_id'],
            'section_id' => $data['section_id'],
            'grade_level' => $data['grade_level'],
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 90.00,
        ]);

        $student->family()->create([
            'guardian_name' => 'Roberto '.$data['last_name'],
            'guardian_occupation' => 'Office Staff',
            'guardian_contact' => '09180000002',
        ]);

        $student->requirement()->create([
            'hard_copies' => [
                'psa' => false,
                'form137' => false,
                'good_moral' => false,
                'diploma' => false,
                'card' => false,
                'picture' => false,
                'saf_annex_e_g11' => false,
                'saf_annex_e_g12' => false,
            ],
            'psa' => ! empty($data['with_disk_file']) ? "students/{$data['lrn']}/sample_psa.txt" : null,
        ]);

        return $student;
    }

    private function markTrashedAt(Model $model, Carbon $deletedAt): void
    {
        $model->timestamps = false;
        $model->forceFill([
            'created_at' => $deletedAt->copy()->subDays(5),
            'updated_at' => $deletedAt,
            'deleted_at' => $deletedAt,
        ])->saveQuietly();
    }
}
