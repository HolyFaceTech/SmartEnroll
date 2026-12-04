@extends('pdf.reports.layout')

@section('content')
    @foreach($groups as $group)
        <div class="section-heading">
            {{ $group['strand_code'] }} — {{ $group['strand_description'] }} ({{ count($group['subjects']) }} Subjects)
        </div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 7%;">No.</th>
                    <th style="width: 18%;">Subject Code</th>
                    <th style="width: 51%;">Subject Description</th>
                    <th style="width: 12%;">Grade Level</th>
                    <th style="width: 12%;">Term</th>
                </tr>
            </thead>
            <tbody>
                @foreach($group['subjects'] as $subject)
                    <tr>
                        <td class="text-center">{{ $loop->iteration }}</td>
                        <td class="text-center font-bold nowrap">{{ $subject['code'] }}</td>
                        <td>{{ $subject['description'] }}</td>
                        <td class="text-center">Grade {{ $subject['grade_level'] }}</td>
                        <td class="text-center">{{ $subject['term'] }} Term</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endforeach
@endsection