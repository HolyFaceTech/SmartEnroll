@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">I. Enrollment Intake Trend</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 37%;">Date / Week Period</th>
                <th style="width: 21%;">New Applications</th>
                <th style="width: 21%;">Officially Enrolled</th>
                <th style="width: 21%;">Cumulative Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach($trend_rows as $row)
                <tr>
                    <td class="font-bold">{{ $row['period'] }}</td>
                    <td class="text-center">{{ $row['new_applications'] }}</td>
                    <td class="text-center">{{ $row['officially_enrolled'] }}</td>
                    <td class="text-center font-bold">{{ $row['cumulative_total'] }}</td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td class="text-right">TOTAL</td>
                <td class="text-center">{{ $totals['applications'] }}</td>
                <td class="text-center">{{ $totals['enrolled'] }}</td>
                <td class="text-center">{{ $totals['applications'] }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-heading">II. Feeder Junior High Schools</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 8%;">Rank</th>
                <th style="width: 62%;">Previous / Feeder School Name</th>
                <th style="width: 15%;">Student Count</th>
                <th style="width: 15%;">% Share</th>
            </tr>
        </thead>
        <tbody>
            @foreach($feeder_schools as $school)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td class="font-bold">{{ $school['school_name'] }}</td>
                    <td class="text-center">{{ $school['count'] }}</td>
                    <td class="text-center">{{ $school['share'] }}%</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="section-heading">III. General Average Distribution</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 64%;">General Average Bracket</th>
                <th style="width: 18%;">Student Count</th>
                <th style="width: 18%;">% Share</th>
            </tr>
        </thead>
        <tbody>
            @foreach($gwa_brackets as $item)
                <tr>
                    <td class="font-bold">{{ $item['bracket'] }}</td>
                    <td class="text-center">{{ $item['count'] }}</td>
                    <td class="text-center">{{ $item['share'] }}%</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="section-heading">IV. Average GWA by Academic Strand</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 34%;">Strand Code</th>
                <th style="width: 22%;">Total Students</th>
                <th style="width: 22%;">With Recorded Grade</th>
                <th style="width: 22%;">Average GWA</th>
            </tr>
        </thead>
        <tbody>
            @foreach($strand_gwa as $item)
                <tr>
                    <td class="font-bold">{{ $item['strand_code'] }}</td>
                    <td class="text-center">{{ $item['student_count'] }}</td>
                    <td class="text-center">{{ $item['graded_count'] }}</td>
                    <td class="text-center font-bold">{{ $item['average_gwa'] }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endsection