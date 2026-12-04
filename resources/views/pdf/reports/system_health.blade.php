@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">I. System Statuses ({{ count($statuses) }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 22%;">Status Name</th>
                <th style="width: 34%;">Description</th>
                <th style="width: 12%;">Status</th>
                <th style="width: 16%;">Created At</th>
                <th style="width: 16%;">Done At</th>
            </tr>
        </thead>
        <tbody>
            @forelse($statuses as $item)
                <tr>
                    <td class="font-bold">{{ $item['name'] }}</td>
                    <td>{{ $item['description'] }}</td>
                    <td class="text-center"><span class="badge">{{ $item['status'] }}</span></td>
                    <td class="text-center">{{ $item['created_at'] }}</td>
                    <td class="text-center">{{ $item['done_at'] }}</td>
                </tr>
            @empty
                <tr><td colspan="5" class="text-center">No system status entries in this date range.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="section-heading">II. Maintenance Logs ({{ count($maintenances) }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24%;">State</th>
                <th style="width: 38%;">Created At</th>
                <th style="width: 38%;">Updated At</th>
            </tr>
        </thead>
        <tbody>
            @forelse($maintenances as $item)
                <tr>
                    <td class="text-center"><span class="badge">{{ $item['state'] }}</span></td>
                    <td class="text-center">{{ $item['created_at'] }}</td>
                    <td class="text-center">{{ $item['updated_at'] }}</td>
                </tr>
            @empty
                <tr><td colspan="3" class="text-center">No maintenance logs in this date range.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="section-heading">III. Recycle Bin Snapshot (Real-Time)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 70%;">Module</th>
                <th style="width: 30%;">Trashed Record Count</th>
            </tr>
        </thead>
        <tbody>
            @foreach($recycle_bin as $item)
                <tr>
                    <td class="font-bold">{{ $item['module'] }}</td>
                    <td class="text-center">{{ $item['trashed_count'] }}</td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td class="text-right">TOTAL TRASHED ITEMS</td>
                <td class="text-center">{{ $total_trashed }}</td>
            </tr>
        </tbody>
    </table>
@endsection