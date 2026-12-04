@extends('pdf.reports.layout')

@section('content')
    <div class="section-heading">System User Accounts &amp; Access Directory ({{ count($rows) }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">No.</th>
                <th style="width: 20%;">Full Name</th>
                <th style="width: 22%;">Email</th>
                <th style="width: 9%;">Role</th>
                <th style="width: 9%;">Status</th>
                <th style="width: 10%;">Email Verified</th>
                <th style="width: 13%;">Last Login</th>
                <th style="width: 13%;">Created At</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td class="font-bold">{{ $row['full_name'] }}</td>
                    <td>{{ $row['email'] }}</td>
                    <td class="text-center"><span class="badge">{{ $row['role'] }}</span></td>
                    <td class="text-center">{{ $row['status'] }}</td>
                    <td class="text-center">{{ $row['is_verified'] }}</td>
                    <td class="text-center">{{ $row['login_at'] }}</td>
                    <td class="text-center">{{ $row['created_at'] }}</td>
                </tr>
            @empty
                <tr><td colspan="8" class="text-center">No user accounts found.</td></tr>
            @endforelse
        </tbody>
    </table>
@endsection