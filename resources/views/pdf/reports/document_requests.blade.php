@extends('pdf.reports.layout')

@section('extra_styles')
    table.data-table { font-size: 7.8pt; }
    table.data-table th, table.data-table td { padding: 3px 4px; }
@endsection

@section('content')
    <div class="section-heading">I. Summary by Document Type</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 46%;">Document Type</th>
                <th style="width: 18%;">Pending</th>
                <th style="width: 18%;">Released</th>
                <th style="width: 18%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach($by_type as $item)
                <tr>
                    <td class="font-bold">{{ $item['type'] }}</td>
                    <td class="text-center">{{ $item['pending'] }}</td>
                    <td class="text-center">{{ $item['released'] }}</td>
                    <td class="text-center font-bold">{{ $item['total'] }}</td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td class="text-right">TOTAL</td>
                <td class="text-center">{{ $totals['pending'] }}</td>
                <td class="text-center">{{ $totals['released'] }}</td>
                <td class="text-center">{{ $totals['total'] }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-heading">II. Itemized Request &amp; Issuance Log</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 10%;">Request Date</th>
                <th style="width: 10%;">LRN</th>
                <th style="width: 14%;">Student Name</th>
                <th style="width: 6%;">Strand</th>
                <th style="width: 12%;">Document Type</th>
                <th style="width: 13%;">Purpose</th>
                <th style="width: 7%;">Status</th>
                <th style="width: 10%;">Released At</th>
                <th style="width: 9%;">Claimed By</th>
                <th style="width: 9%;">Processed By</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td class="text-center">{{ $row['request_date'] }}</td>
                    <td class="text-center nowrap">{{ $row['lrn'] }}</td>
                    <td class="font-bold">{{ $row['student_name'] }}</td>
                    <td class="text-center">{{ $row['strand_code'] }}</td>
                    <td>{{ $row['type'] }}</td>
                    <td>{{ $row['purpose'] }}</td>
                    <td class="text-center"><span class="badge">{{ $row['status'] }}</span></td>
                    <td class="text-center">{{ $row['released_at'] }}</td>
                    <td>{{ $row['claimed_by'] }}</td>
                    <td>{{ $row['processed_by'] }}</td>
                </tr>
            @empty
                <tr><td colspan="10" class="text-center">No document request records found.</td></tr>
            @endforelse
        </tbody>
    </table>
@endsection