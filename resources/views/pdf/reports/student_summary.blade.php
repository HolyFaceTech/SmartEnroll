@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">I. Breakdown by Grade Level</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 30%;">Grade Level</th>
                <th style="width: 14%;">Male</th>
                <th style="width: 14%;">Female</th>
                <th style="width: 14%;">Face-to-Face</th>
                <th style="width: 14%;">Modular</th>
                <th style="width: 14%;">Total</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="font-bold">Grade 11</td>
                <td class="text-center">{{ $grade_breakdown['11']['male'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['11']['female'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['11']['f2f'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['11']['modular'] ?? 0 }}</td>
                <td class="text-center font-bold">{{ $grade_breakdown['11']['total'] ?? 0 }}</td>
            </tr>
            <tr>
                <td class="font-bold">Grade 12</td>
                <td class="text-center">{{ $grade_breakdown['12']['male'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['12']['female'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['12']['f2f'] ?? 0 }}</td>
                <td class="text-center">{{ $grade_breakdown['12']['modular'] ?? 0 }}</td>
                <td class="text-center font-bold">{{ $grade_breakdown['12']['total'] ?? 0 }}</td>
            </tr>
            <tr class="total-row">
                <td class="text-right">GRAND TOTAL</td>
                <td class="text-center">{{ $totals['male'] }}</td>
                <td class="text-center">{{ $totals['female'] }}</td>
                <td class="text-center">{{ $totals['f2f'] }}</td>
                <td class="text-center">{{ $totals['modular'] }}</td>
                <td class="text-center">{{ $totals['total'] }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-heading">II. Breakdown by Academic Strand</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 30%;">Strand</th>
                <th style="width: 14%;">Grade 11</th>
                <th style="width: 14%;">Grade 12</th>
                <th style="width: 14%;">Face-to-Face</th>
                <th style="width: 14%;">Modular</th>
                <th style="width: 14%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse($by_strand as $row)
                <tr>
                    <td class="font-bold">{{ $row['code'] }}</td>
                    <td class="text-center">{{ $row['grade_11'] }}</td>
                    <td class="text-center">{{ $row['grade_12'] }}</td>
                    <td class="text-center">{{ $row['f2f'] }}</td>
                    <td class="text-center">{{ $row['modular'] }}</td>
                    <td class="text-center font-bold">{{ $row['total'] }}</td>
                </tr>
            @empty
                <tr><td colspan="6" class="text-center">No strand records found.</td></tr>
            @endforelse
            <tr class="total-row">
                <td class="text-right">TOTAL</td>
                <td class="text-center">{{ $totals['grade_11'] }}</td>
                <td class="text-center">{{ $totals['grade_12'] }}</td>
                <td class="text-center">{{ $totals['f2f'] }}</td>
                <td class="text-center">{{ $totals['modular'] }}</td>
                <td class="text-center">{{ $totals['total'] }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-heading">III. Breakdown by Section</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 32%;">Section</th>
                <th style="width: 16%;">Strand</th>
                <th style="width: 10%;">Grade</th>
                <th style="width: 14%;">Face-to-Face</th>
                <th style="width: 14%;">Modular</th>
                <th style="width: 14%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse($by_section as $row)
                <tr>
                    <td class="font-bold">{{ $row['name'] }}</td>
                    <td class="text-center">{{ $row['strand_code'] }}</td>
                    <td class="text-center">{{ $row['grade_level'] }}</td>
                    <td class="text-center">{{ $row['f2f'] }}</td>
                    <td class="text-center">{{ $row['modular'] }}</td>
                    <td class="text-center font-bold">{{ $row['total'] }}</td>
                </tr>
            @empty
                <tr><td colspan="6" class="text-center">No section records found.</td></tr>
            @endforelse
            <tr class="total-row">
                <td colspan="3" class="text-right">TOTAL</td>
                <td class="text-center">{{ $totals['f2f'] }}</td>
                <td class="text-center">{{ $totals['modular'] }}</td>
                <td class="text-center">{{ $totals['total'] }}</td>
            </tr>
        </tbody>
    </table>

    @if(!empty($is_overview) && !empty($by_status))
        <div class="section-heading">IV. Breakdown by Enrollment Status</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 28%;">Status</th>
                    <th style="width: 12%;">Grade 11</th>
                    <th style="width: 12%;">Grade 12</th>
                    <th style="width: 12%;">Male</th>
                    <th style="width: 12%;">Female</th>
                    <th style="width: 12%;">F2F / Mod</th>
                    <th style="width: 12%;">Total</th>
                </tr>
            </thead>
            <tbody>
                @foreach($by_status as $row)
                    <tr>
                        <td class="font-bold">{{ $row['label'] }}</td>
                        <td class="text-center">{{ $row['grade_11'] }}</td>
                        <td class="text-center">{{ $row['grade_12'] }}</td>
                        <td class="text-center">{{ $row['male'] }}</td>
                        <td class="text-center">{{ $row['female'] }}</td>
                        <td class="text-center">{{ $row['f2f'] }} / {{ $row['modular'] }}</td>
                        <td class="text-center font-bold">{{ $row['total'] }}</td>
                    </tr>
                @endforeach
                <tr class="total-row">
                    <td class="text-right">GRAND TOTAL</td>
                    <td class="text-center">{{ $totals['grade_11'] }}</td>
                    <td class="text-center">{{ $totals['grade_12'] }}</td>
                    <td class="text-center">{{ $totals['male'] }}</td>
                    <td class="text-center">{{ $totals['female'] }}</td>
                    <td class="text-center">{{ $totals['f2f'] }} / {{ $totals['modular'] }}</td>
                    <td class="text-center">{{ $totals['total'] }}</td>
                </tr>
            </tbody>
        </table>
    @endif
@endsection