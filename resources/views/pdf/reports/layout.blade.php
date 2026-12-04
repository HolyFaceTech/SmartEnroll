<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $report_title }}</title>
    <style>
        @page {
            margin: 35px 40px 55px 40px;
        }

        body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 9pt;
            color: #000;
            line-height: 1.3;
        }

        .text-center { 
            text-align: center; 
        }

        .text-right { 
            text-align: right; 
        }

        .text-left { 
            text-align: left; 
        }

        .font-bold { 
            font-weight: bold; 
        }

        .uppercase { 
            text-transform: uppercase; 
        }

        .nowrap { 
            white-space: nowrap; 
        }

        .header-container {
            text-align: center;
            margin-bottom: 16px;
        }

        .logo {
            width: 68px;
            height: auto;
            margin-bottom: 4px;
        }

        .school-name {
            font-size: 14pt;
            font-weight: bold;
            text-transform: uppercase;
        }

        .school-addr {
            font-size: 8.5pt;
            text-transform: uppercase;
        }

        .report-title {
            text-align: center;
            font-size: 12pt;
            font-weight: bold;
            text-transform: uppercase;
            text-decoration: underline;
            margin: 14px 0 14px 0;
        }

        .meta-table {
            width: 100%;
            margin-bottom: 16px;
            font-size: 9pt;
            border-collapse: collapse;
        }

        .meta-table td {
            padding: 3px 0;
            vertical-align: top;
        }

        .meta-table td.meta-label {
            font-weight: bold;
            width: 16%;
            white-space: nowrap;
            padding-right: 6px;
        }

        .meta-table td.meta-val {
            width: 34%;
            padding-right: 12px;
        }

        table.kpi-table {
            width: 100%;
            border-collapse: collapse;
            margin: 0 0 14px 0;
            page-break-inside: avoid;
        }

        table.kpi-table td {
            border: 1.5px solid #000;
            background: #f5f5f5;
            padding: 7px 6px;
            text-align: center;
            vertical-align: middle;
        }

        .kpi-label {
            font-size: 7.5pt;
            text-transform: uppercase;
            display: block;
            margin-bottom: 2px;
        }

        .kpi-value {
            font-size: 13pt;
            font-weight: bold;
            display: block;
        }

        .kpi-sub {
            font-size: 7pt;
            color: #444;
            display: block;
            margin-top: 2px;
        }

        .section-heading {
            font-size: 10.5pt;
            font-weight: bold;
            color: #3F9AAE;
            text-transform: uppercase;
            margin: 16px 0 5px 0;
            page-break-after: avoid;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            font-size: 8.5pt;
        }

        table.data-table thead {
            display: table-header-group;
        }

        table.data-table tr {
            page-break-inside: avoid;
        }

        table.data-table th,
        table.data-table td {
            border: 1px solid #000;
            padding: 4px 5px;
            vertical-align: top;
        }

        table.data-table th {
            background-color: #e4e4e4;
            text-align: center;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 8pt;
        }

        table.data-table tr.group-row td {
            background-color: #dcdcdc;
            font-weight: bold;
            text-transform: uppercase;
        }

        table.data-table tr.total-row td {
            background-color: #efefef;
            font-weight: bold;
        }

        .badge {
            display: inline-block;
            padding: 1px 4px;
            border: 1px solid #000;
            font-size: 7.5pt;
            font-weight: bold;
            text-transform: uppercase;
        }

        .sig-table {
            width: 100%;
            margin-top: 32px;
            border: none;
            page-break-inside: avoid;
        }

        .sig-table td {
            border: none;
            vertical-align: top;
            text-align: center;
            width: 50%;
            padding: 0 15px;
        }

        .sig-line {
            font-weight: bold;
            text-transform: uppercase;
            margin-top: 32px;
            border-top: 1px solid #000;
            display: inline-block;
            width: 80%;
            padding-top: 4px;
        }

        .sig-role {
            font-size: 8.5pt;
            font-style: italic;
            display: block;
            margin-top: 2px;
        }

        .legal-notice {
            margin-top: 24px;
            text-align: center;
            font-size: 7.5pt;
            font-style: italic;
            border-top: 1px solid #aaa;
            padding-top: 8px;
            color: #444;
            page-break-inside: avoid;
        }

        .running-footer {
            position: fixed;
            bottom: -35px;
            left: 0;
            right: 0;
            height: 22px;
            font-size: 7.5pt;
            color: #444;
            border-top: 1px solid #ccc;
            padding-top: 4px;
        }

        .running-footer table {
            width: 100%;
            border-collapse: collapse;
        }

        .page-num:after {
            content: "Page " counter(page);
        }

        @yield('extra_styles')
    </style>
</head>
<body>

    {{-- Running Footer on Every Page --}}
    <div class="running-footer">
        <table>
            <tr>
                <td class="text-left">Report ID: {{ $report_id }} | Generated: {{ $date_generated }}</td>
                <td class="text-right"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    {{-- School Letterhead --}}
    <div class="header-container">
        @if(!empty($logo_data))
            <img src="{{ $logo_data }}" class="logo" alt="School Logo"><br>
        @endif
        <div class="school-name">HOLY FACE OF JESUS LYCEUM OF SAN JOSE INC.</div>
        <div class="school-addr">BLK 5 LOT 28-34 VALENTINO VILLAGE, SAN JOSE, RODRIGUEZ, RIZAL</div>
        <div class="school-addr">Contact No.: 09164369291</div>
    </div>

    {{-- Title & Applied Filters (2-Row Symmetrical Meta) --}}
    <div class="report-title">{{ $report_title }}</div>
    <table class="meta-table">
        <tr>
            <td class="meta-label">REPORT ID:</td>
            <td class="meta-val">{{ $report_id }}</td>
            <td class="meta-label">GENERATED:</td>
            <td class="meta-val">{{ $date_generated }}</td>
        </tr>
        <tr>
            <td class="meta-label">FILTERS:</td>
            <td class="meta-val">{{ $filter_summary ?? 'All Records' }}</td>
            <td class="meta-label">GENERATED BY:</td>
            <td class="meta-val">{{ strtoupper($generated_by) }}</td>
        </tr>
    </table>

    {{-- Optional KPI Summary Strip --}}
    @if(!empty($kpis))
        <table class="kpi-table">
            <tr>
                @foreach($kpis as $kpi)
                    <td style="width: {{ 100 / count($kpis) }}%;">
                        <span class="kpi-label">{{ $kpi['label'] }}</span>
                        <span class="kpi-value">{{ $kpi['value'] }}</span>
                        @if(!empty($kpi['sub']))
                            <span class="kpi-sub">{{ $kpi['sub'] }}</span>
                        @endif
                    </td>
                @endforeach
            </tr>
        </table>
    @endif

    {{-- Report-Specific Content --}}
    @yield('content')

    <p class="text-center" style="margin-top: 18px; font-size: 8.5pt;">*** NOTHING FOLLOWS ***</p>

    {{-- Signatories --}}
    <table class="sig-table">
        <tr>
            <td>
                <div>Prepared &amp; Generated by:</div>
                <div class="sig-line">{{ strtoupper($generated_by) }}</div>
                <span class="sig-role">Prepared By / Authorized Personnel</span>
            </td>
            <td>
                <div>Noted / Certified Correct by:</div>
                <div class="sig-line">{{ strtoupper($registrar_name) }}</div>
                <span class="sig-role">School Registrar / Head</span>
            </td>
        </tr>
    </table>

    {{-- Legal Disclaimer --}}
    <div class="legal-notice">
        This document is a system-generated official report of Holy Face of Jesus Lyceum of San Jose Inc. (SmartEnroll).<br>
        Any unauthorized alteration, erasure, or tampering is punishable under
        <strong>Republic Act No. 10175</strong> and <strong>Article 172 of the Revised Penal Code</strong>.
    </div>

</body>
</html>