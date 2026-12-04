@extends('pdf.reports.layout')

@section('extra_styles')
    table.data-table { font-size: 8pt; }
    table.data-table th, table.data-table td { padding: 3px 4px; }
@endsection

@section('content')
    <div class="section-heading">Students with Incomplete Requirements ({{ count($rows) }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">No.</th>
                <th style="width: 11%;">LRN</th>
                <th style="width: 17%;">Full Name</th>
                <th style="width: 12%;">Grade / Strand / Section</th>
                <th style="width: 7%;">Status</th>
                <th style="width: 16%;">Missing Digital Files</th>
                <th style="width: 16%;">Missing Hard Copies</th>
                <th style="width: 8%;">Student Contact</th>
                <th style="width: 9%;">Guardian Contact</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td class="text-center nowrap">{{ $row['lrn'] }}</td>
                    <td class="font-bold">{{ $row['full_name'] }}</td>
                    <td class="text-center">G{{ $row['grade_level'] }} / {{ $row['strand_code'] }} / {{ $row['section_name'] }}</td>
                    <td class="text-center">{{ $row['status'] }}</td>
                    <td>{{ $row['missing_digital'] }}</td>
                    <td>{{ $row['missing_hard_copies'] }}</td>
                    <td class="text-center nowrap">{{ $row['contact_number'] }}</td>
                    <td class="text-center nowrap">{{ $row['guardian_contact'] }}</td>
                </tr>
            @empty
                <tr><td colspan="9" class="text-center">No deficient student records found.</td></tr>
            @endforelse
        </tbody>
    </table>
@endsection