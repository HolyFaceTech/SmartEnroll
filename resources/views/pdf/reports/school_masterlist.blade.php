@extends('pdf.reports.layout')

@section('extra_styles')
    table.data-table { font-size: 8pt; }
    table.data-table th, table.data-table td { padding: 3px 4px; }
@endsection

@section('content')
    @if($layout === 'grouped')
        @foreach($grouped_students as $sectionName => $students)
            @php
                $collection = collect($students);
                $males = $collection->filter(fn ($s) => $s['gender'] !== 'Female')->values();
                $females = $collection->filter(fn ($s) => $s['gender'] === 'Female')->values();
            @endphp

            <div class="section-heading">SECTION: {{ $sectionName }} (Total: {{ $collection->count() }})</div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width: 4%;">No.</th>
                        <th style="width: 11%;">Student No.</th>
                        <th style="width: 12%;">LRN</th>
                        <th style="width: 24%;">Full Name</th>
                        <th style="width: 7%;">Gender</th>
                        <th style="width: 9%;">Grade &amp; Term</th>
                        <th style="width: 8%;">Strand</th>
                        <th style="width: 10%;">Section</th>
                        <th style="width: 8%;">Modality</th>
                        <th style="width: 7%;">Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="group-row">
                        <td colspan="10">MALE ({{ $males->count() }})</td>
                    </tr>
                    @forelse($males as $s)
                        <tr>
                            <td class="text-center">{{ $loop->iteration }}</td>
                            <td class="text-center nowrap">{{ $s['student_number'] }}</td>
                            <td class="text-center nowrap">{{ $s['lrn'] }}</td>
                            <td class="font-bold">{{ $s['full_name'] }}</td>
                            <td class="text-center">{{ $s['gender'] }}</td>
                            <td class="text-center">G{{ $s['grade_level'] }} - {{ $s['term'] }}</td>
                            <td class="text-center">{{ $s['strand_code'] }}</td>
                            <td class="text-center">{{ $s['section_name'] }}</td>
                            <td class="text-center">{{ $s['learning_modality'] }}</td>
                            <td class="text-center">{{ $s['status'] }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="10" class="text-center">No male students in this section.</td></tr>
                    @endforelse

                    <tr class="group-row">
                        <td colspan="10">FEMALE ({{ $females->count() }})</td>
                    </tr>
                    @forelse($females as $s)
                        <tr>
                            <td class="text-center">{{ $loop->iteration }}</td>
                            <td class="text-center nowrap">{{ $s['student_number'] }}</td>
                            <td class="text-center nowrap">{{ $s['lrn'] }}</td>
                            <td class="font-bold">{{ $s['full_name'] }}</td>
                            <td class="text-center">{{ $s['gender'] }}</td>
                            <td class="text-center">G{{ $s['grade_level'] }} - {{ $s['term'] }}</td>
                            <td class="text-center">{{ $s['strand_code'] }}</td>
                            <td class="text-center">{{ $s['section_name'] }}</td>
                            <td class="text-center">{{ $s['learning_modality'] }}</td>
                            <td class="text-center">{{ $s['status'] }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="10" class="text-center">No female students in this section.</td></tr>
                    @endforelse
                </tbody>
            </table>
        @endforeach
    @else
        <div class="section-heading">School-Wide Student Masterlist (Flat LIS Order)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 4%;">No.</th>
                    <th style="width: 11%;">Student No.</th>
                    <th style="width: 12%;">LRN</th>
                    <th style="width: 24%;">Full Name</th>
                    <th style="width: 7%;">Gender</th>
                    <th style="width: 9%;">Grade &amp; Term</th>
                    <th style="width: 8%;">Strand</th>
                    <th style="width: 10%;">Section</th>
                    <th style="width: 8%;">Modality</th>
                    <th style="width: 7%;">Status</th>
                </tr>
            </thead>
            <tbody>
                @foreach($flat_students as $s)
                    <tr>
                        <td class="text-center">{{ $loop->iteration }}</td>
                        <td class="text-center nowrap">{{ $s['student_number'] }}</td>
                        <td class="text-center nowrap">{{ $s['lrn'] }}</td>
                        <td class="font-bold">{{ $s['full_name'] }}</td>
                        <td class="text-center">{{ $s['gender'] }}</td>
                        <td class="text-center">G{{ $s['grade_level'] }} - {{ $s['term'] }}</td>
                        <td class="text-center">{{ $s['strand_code'] }}</td>
                        <td class="text-center">{{ $s['section_name'] }}</td>
                        <td class="text-center">{{ $s['learning_modality'] }}</td>
                        <td class="text-center">{{ $s['status'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif
@endsection