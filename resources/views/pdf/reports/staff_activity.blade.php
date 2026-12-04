@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">Staff Activity &amp; Productivity Matrix</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 20%;">Staff Name</th>
                <th style="width: 8%;">Role</th>
                <th style="width: 7%;">Logins</th>
                <th style="width: 7%;">Creates</th>
                <th style="width: 7%;">Updates</th>
                <th style="width: 7%;">Deletes</th>
                <th style="width: 9%;">Exports</th>
                <th style="width: 7%;">Imports</th>
                <th style="width: 10%;">Total Actions</th>
                <th style="width: 18%;">Last Activity</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td class="font-bold">{{ $row['staff_name'] }}</td>
                    <td class="text-center"><span class="badge">{{ $row['role'] }}</span></td>
                    <td class="text-center">{{ $row['logins'] }}</td>
                    <td class="text-center">{{ $row['creates'] }}</td>
                    <td class="text-center">{{ $row['updates'] }}</td>
                    <td class="text-center">{{ $row['deletes'] }}</td>
                    <td class="text-center">{{ $row['exports'] }}</td>
                    <td class="text-center">{{ $row['imports'] }}</td>
                    <td class="text-center font-bold">{{ $row['total_actions'] }}</td>
                    <td class="text-center">{{ $row['last_activity'] }}</td>
                </tr>
            @empty
                <tr><td colspan="10" class="text-center">No activity logs found for this period.</td></tr>
            @endforelse
            <tr class="total-row">
                <td colspan="2" class="text-right">GRAND TOTAL</td>
                <td class="text-center">{{ $totals['logins'] }}</td>
                <td class="text-center">{{ $totals['creates'] }}</td>
                <td class="text-center">{{ $totals['updates'] }}</td>
                <td class="text-center">{{ $totals['deletes'] }}</td>
                <td class="text-center">{{ $totals['exports'] }}</td>
                <td class="text-center">{{ $totals['imports'] }}</td>
                <td class="text-center">{{ $totals['total_actions'] }}</td>
                <td class="text-center">—</td>
            </tr>
        </tbody>
    </table>
@endsection