@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">Section Capacity &amp; Slot Utilization Summary</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 22%;">Section Name</th>
                <th style="width: 12%;">Strand</th>
                <th style="width: 10%;">Grade</th>
                <th style="width: 11%;">Capacity</th>
                <th style="width: 11%;">Enrolled</th>
                <th style="width: 11%;">Remaining</th>
                <th style="width: 11%;">% Full</th>
                <th style="width: 12%;">Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td class="font-bold">{{ $row['name'] }}</td>
                    <td class="text-center">{{ $row['strand_code'] }}</td>
                    <td class="text-center">Grade {{ $row['grade_level'] }}</td>
                    <td class="text-center">{{ $row['capacity'] }}</td>
                    <td class="text-center font-bold">{{ $row['enrolled'] }}</td>
                    <td class="text-center">{{ $row['remaining'] }}</td>
                    <td class="text-center">{{ $row['utilization'] }}%</td>
                    <td class="text-center">
                        <span class="badge">{{ $row['status_label'] }}</span>
                    </td>
                </tr>
            @empty
                <tr><td colspan="8" class="text-center">No sections found.</td></tr>
            @endforelse
            <tr class="total-row">
                <td colspan="3" class="text-right">OVERALL TOTAL</td>
                <td class="text-center">{{ $totals['capacity'] }}</td>
                <td class="text-center">{{ $totals['enrolled'] }}</td>
                <td class="text-center">{{ $totals['remaining'] }}</td>
                <td class="text-center">{{ $totals['utilization'] }}%</td>
                <td class="text-center">—</td>
            </tr>
        </tbody>
    </table>
@endsection