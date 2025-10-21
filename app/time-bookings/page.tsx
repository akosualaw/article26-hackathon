'use client';

import { useEffect, useState } from 'react';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Checkbox } from 'primereact/checkbox';
import { InputNumber } from 'primereact/inputnumber';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputTextarea } from 'primereact/inputtextarea';
import { Toast } from 'primereact/toast';
import { useRef } from 'react';
import Header from '../components/Header';

interface TimeBooking {
  id: number;
  user_id: number;
  booking_account_id: number;
  date: string;
  start_time: string;
  end_time: string;
  comment: string;
  user_name: string;
  booking_account_name: string;
  project_name: string;
  is_batch?: boolean;
}

interface BookingAccount {
  id: number;
  name: string;
  project_name: string;
  customer_name: string;
}

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
}

export default function TimeBookingsPage() {
  const [date, setDate] = useState<Date | null>(new Date());
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [comment, setComment] = useState('');
  const [batchVisible, setBatchVisible] = useState(false);
  const [batchStartDate, setBatchStartDate] = useState<Date | null>(null);
  const [batchEndDate, setBatchEndDate] = useState<Date | null>(null);
  const [batchWeekdays, setBatchWeekdays] = useState<string[]>([]);
  const [batchStartTime, setBatchStartTime] = useState<Date | null>(null);
  const [batchEndTime, setBatchEndTime] = useState<Date | null>(null);
  const [estimatedOccurrences, setEstimatedOccurrences] = useState<number | null>(null);
  const [bookingAccounts, setBookingAccounts] = useState<BookingAccount[]>([]);
  const [selectedBookingAccount, setSelectedBookingAccount] = useState<BookingAccount | null>(null);
  const [timeBookings, setTimeBookings] = useState<TimeBooking[]>([]);
  const [visible, setVisible] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<Date | null>(null);
  const toast = useRef<Toast>(null);
  const [editingBooking, setEditingBooking] = useState<TimeBooking | null>(null);

  useEffect(() => {
    // Fetch booking accounts
    fetch('/api/booking-accounts')
      .then(res => res.json())
      .then(data => {
        const accounts = data.booking_accounts || [];
        setBookingAccounts(accounts);
      });

    // Fetch users
    fetch('/api/users')
      .then(res => res.json())
      .then(data => setUsers(data.users));

    // Fetch departments (simple list from users unique departments)
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        const depts = Array.from(new Set((data.users || []).map((u: any) => u.department))).filter(Boolean) as string[];
        setDepartments(depts);
      });

    // Fetch time bookings
    fetchTimeBookings();
  }, []);

  const fetchTimeBookings = () => {
    fetch('/api/time-bookings')
      .then(res => res.json())
      .then(data => setTimeBookings(Array.isArray(data) ? data : []));
  };

  // PM: compute weekly summary for selected department and week
  const computeWeeklySummary = () => {
    if (!weekStart) return null;
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    // Filter bookings within week and department (if selected)
    const filtered = timeBookings.filter(tb => {
      const d = new Date(tb.date);
      if (d < start || d > end) return false;
      if (selectedDept) {
        // find user and check department
        const user = users.find(u => u.id === tb.user_id);
        if (!user) return false;
        if (user.department !== selectedDept) return false;
      }
      return true;
    });

    // aggregate hours per user
    const perUser: Record<number, number> = {};
    for (const b of filtered) {
      const st = new Date(`1970-01-01T${b.start_time}`);
      const en = new Date(`1970-01-01T${b.end_time}`);
      const hrs = getDailyHours(st, en);
      perUser[b.user_id] = (perUser[b.user_id] || 0) + hrs;
    }

    const entries = Object.keys(perUser).map(uid => ({ userId: parseInt(uid), hours: perUser[parseInt(uid)] }));
    const teamTotal = entries.reduce((s, e) => s + e.hours, 0);
    return { entries, teamTotal };
  };

  // Helpers for time calculations
  const msToHours = (ms: number) => ms / (1000 * 60 * 60);

  const getDailyHours = (start?: Date | null, end?: Date | null) => {
    if (!start || !end) return 0;
    return msToHours(end.getTime() - start.getTime());
  };

  const computeBatchSummary = () => {
    if (!batchStartDate || !batchEndDate || !batchWeekdays.length || !batchStartTime || !batchEndTime) return null;
    const weekdayMap: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
    const selectedDays = batchWeekdays.map(w => weekdayMap[w]);
    const start = new Date(batchStartDate);
    const end = new Date(batchEndDate);
    let totalDays = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (selectedDays.includes(d.getDay())) totalDays++;
    }
    const hoursPerDay = getDailyHours(batchStartTime, batchEndTime);
    const totalHours = totalDays * hoursPerDay;
    const diffDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    const weeks = Math.max(1, Math.ceil(diffDays / 7));
    const avgHoursPerWeek = totalHours / weeks;
    return { totalDays, totalHours, weeks, avgHoursPerWeek };
  };

  const handleSubmit = async () => {
    if (!startTime || !endTime || !selectedBookingAccount || !selectedUser || !date) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'Please fill in all required fields',
        life: 3000
      });
      return;
    }

    // Check if end time is before start time
    if (endTime < startTime) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'End time cannot be before start time',
        life: 3000
      });
      return;
    }

    // ArbZG Compliance Checks
    const workingHours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60); // hours

    // Check maximum daily working hours (10 hours according to ArbZG)
    if (workingHours > 10) {
      toast.current?.show({
        severity: 'error',
        summary: 'ArbZG Compliance Error',
        detail: 'Maximum daily working time of 10 hours exceeded',
        life: 3000
      });
      return;
    }

    // Check for minimum break time (30 minutes for 6-9 hours, 45 minutes for >9 hours)
    if (workingHours > 6 && workingHours <= 9) {
      toast.current?.show({
        severity: 'warn',
        summary: 'Break Time Required',
        detail: 'Please ensure a minimum break time of 30 minutes',
        life: 5000
      });
    } else if (workingHours > 9) {
      toast.current?.show({
        severity: 'warn',
        summary: 'Break Time Required',
        detail: 'Please ensure a minimum break time of 45 minutes',
        life: 5000
      });
    }

  const formattedDate = date ? new Date(date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    
    // Format times as HH:mm:ss
    const formatTime = (date: Date) => {
      return date.toTimeString().split(' ')[0];  // This will return HH:mm:ss format
    };

    const formattedStartTime = formatTime(startTime);
    const formattedEndTime = formatTime(endTime);

    const booking = {
      userId: selectedUser.id,
      bookingAccountId: selectedBookingAccount.id,
      date: formattedDate,
      startTime: formattedStartTime,
      endTime: formattedEndTime,
      comment
    };

    // If editing an existing booking, call PUT instead
    if (editingBooking) {
      try {
        const response = await fetch('/api/time-bookings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingBooking.id, bookingAccountId: booking.bookingAccountId, date: booking.date, startTime: booking.startTime, endTime: booking.endTime, comment: booking.comment })
        });

        if (!response.ok) throw new Error('Failed to update booking');

        toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Time booking updated successfully', life: 3000 });
        setVisible(false);
        setEditingBooking(null);
        fetchTimeBookings();
        resetForm();
        return;
      } catch (error) {
        console.error('Update error:', error);
        toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to update time booking', life: 3000 });
        return;
      }
    }
    console.log('Sending booking data:', booking);

    try {
      const response = await fetch('/api/time-bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(booking),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Error response:', errorData);
        const msg = (errorData && (errorData.message || errorData.error)) || 'Failed to create booking';
        throw new Error(msg);
      }

      toast.current?.show({
        severity: 'success',
        summary: 'Success',
        detail: 'Time booking created successfully',
        life: 3000
      });

      setVisible(false);
      fetchTimeBookings();
      resetForm();
    } catch (err) {
      console.error('Error details:', err);
      const errorMessage = err instanceof Error ? (err.message === 'Failed to create booking' ? 'Please check if all fields are valid and try again' : err.message) : 'An unknown error occurred';
      toast.current?.show({ severity: 'error', summary: 'Error', detail: errorMessage, life: 3000 });
    }
  };

  const resetForm = () => {
    setDate(new Date());
    setStartTime(null);
    setEndTime(null);
    setComment('');
    setSelectedBookingAccount(null);
    setSelectedUser(null);
  };

  const formatDateTime = (date: string) => {
    return new Date(date).toLocaleDateString();
  };

  return (
    <div>
      <Toast ref={toast} />
      <div className="bg-white shadow-lg border-b-4" style={{borderBottomColor: 'var(--brand-color)'}}>
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold" style={{color: 'var(--brand-color)'}}>Time Bookings</h1>
              <p className="text-gray-600 mt-1">Manage your daily working time slots and project assignments</p>
            </div>
            <div className="flex items-center gap-3">
              <Button 
                label="Add Batch Booking" 
                icon="pi pi-calendar-plus" 
                onClick={() => setBatchVisible(true)}
                style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
              />
              <Button 
                label="Add Single Booking" 
                icon="pi pi-plus" 
                onClick={() => setVisible(true)}
                style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
              />
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="mb-6">
        <div className="flex gap-4 items-end">
          <div className="flex flex-col gap-2">
            <label className="text-sm">Filter by Department (Team)</label>
            <Dropdown value={selectedDept} options={departments} onChange={(e) => setSelectedDept(e.value)} placeholder="All Departments" className="w-64" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm">Week start</label>
            <Calendar value={weekStart} onChange={(e: any) => setWeekStart(e?.value ?? null)} dateFormat="yy-mm-dd" className="w-44" />
          </div>
          <div className="ml-auto">
            {weekStart && (
              (() => {
                const summary = computeWeeklySummary();
                if (!summary) return null;
                return (
                  <div className="p-4 bg-white border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Weekly Summary</h3>
                    <p className="text-sm">Team total hours: {summary.teamTotal.toFixed(2)} h</p>
                    <div className="mt-2">
                      {summary.entries.map(en => {
                        const u = users.find(x => x.id === en.userId);
                        return (
                          <div key={en.userId} className="text-sm">{u ? u.name : en.userId}: {en.hours.toFixed(2)} h</div>
                        );
                      })}
                      <p className="text-sm mt-2">Compared to 40h/week: { (summary.teamTotal - (40 * (summary.entries.length || 1))).toFixed(2) } h (team)</p>
                    </div>
                    <div className="mt-3">
                      <Button label="Download CSV" icon="pi pi-download" onClick={() => {
                        const ws = weekStart ? weekStart.toISOString().split('T')[0] : '';
                        const dept = selectedDept ? `&department=${encodeURIComponent(selectedDept)}` : '';
                        const url = `/api/reports/weekly?weekStart=${ws}${dept}`;
                        // Open in new tab to trigger download
                        window.open(url, '_blank');
                      }} />
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Bookings</h2>
        <DataTable 
          value={timeBookings.filter(b => !b.is_batch)} 
          stripedRows 
          paginator 
          rows={10}
          tableStyle={{ minWidth: '50rem' }}
          className="shadow-md rounded-lg overflow-hidden"
        >
          <Column field="date" header="Date" body={(rowData) => formatDateTime(rowData.date)} />
          <Column field="start_time" header="Start Time" />
          <Column field="end_time" header="End Time" />
          <Column field="user_name" header="User" />
          <Column field="booking_account_name" header="Booking Account" />
          <Column field="project_name" header="Project" />
          <Column field="comment" header="Comment" />
          <Column
            header="Actions"
            body={(row: TimeBooking) => (
              <div className="flex gap-2">
                <Button
                  icon="pi pi-pencil"
                  className="p-button-text"
                  onClick={() => {
                    // populate form for editing
                    setEditingBooking(row);
                    setSelectedUser({ id: row.user_id, name: row.user_name, email: '', role: '', department: '' });
                    setSelectedBookingAccount({ id: row.booking_account_id, name: row.booking_account_name, project_name: row.project_name, customer_name: '' });
                    setDate(new Date(row.date));
                    setStartTime(new Date(`1970-01-01T${row.start_time}`));
                    setEndTime(new Date(`1970-01-01T${row.end_time}`));
                    setComment(row.comment || '');
                    setVisible(true);
                }}
              />
              <Button
                icon="pi pi-trash"
                className="p-button-text"
                onClick={async () => {
                  if (!confirm('Delete this booking?')) return;
                  try {
                    const res = await fetch(`/api/time-bookings?id=${row.id}`, { method: 'DELETE' });
                    if (!res.ok) throw new Error('Delete failed');
                    toast.current?.show({ severity: 'success', summary: 'Deleted', detail: 'Booking deleted', life: 3000 });
                    fetchTimeBookings();
                  } catch (err) {
                    console.error('Delete error', err);
                    toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to delete booking', life: 3000 });
                  }
                }}
              />
            </div>
          )}
        />
      </DataTable>
      </div>

      //<div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Bookings</h2>
        <DataTable 
          value={timeBookings.filter(b => b.is_batch)} 
          stripedRows 
          paginator 
          rows={10}
          tableStyle={{ minWidth: '50rem' }}
          className="shadow-md rounded-lg overflow-hidden"
        >
          <Column field="date" header="Date" body={(rowData) => formatDateTime(rowData.date)} />
          <Column field="start_time" header="Start Time" />
          <Column field="end_time" header="End Time" />
          <Column field="user_name" header="User" />
          <Column field="booking_account_name" header="Booking Account" />
          <Column field="project_name" header="Project" />
          <Column field="comment" header="Comment" />
          <Column
            header="Actions"
            body={(row: TimeBooking) => (
              <div className="flex gap-2">
                <Button
                  icon="pi pi-pencil"
                  className="p-button-text"
                  onClick={() => {
                    setEditingBooking(row);
                    setSelectedUser({ id: row.user_id, name: row.user_name, email: '', role: '', department: '' });
                    setSelectedBookingAccount({ id: row.booking_account_id, name: row.booking_account_name, project_name: row.project_name, customer_name: '' });
                    setDate(new Date(row.date));
                    setStartTime(new Date(`1970-01-01T${row.start_time}`));
                    setEndTime(new Date(`1970-01-01T${row.end_time}`));
                    setComment(row.comment || '');
                    setVisible(true);
                  }}
                />
                <Button
                  icon="pi pi-trash"
                  className="p-button-text"
                  onClick={async () => {
                    if (!confirm('Delete this booking?')) return;
                    try {
                      const res = await fetch(`/api/time-bookings?id=${row.id}`, { method: 'DELETE' });
                      if (!res.ok) throw new Error('Delete failed');
                      toast.current?.show({ severity: 'success', summary: 'Deleted', detail: 'Booking deleted', life: 3000 });
                      fetchTimeBookings();
                    } catch (err) {
                      console.error('Delete error', err);
                      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to delete booking', life: 3000 });
                    }
                  }}
                />
              </div>
            )}
          />
        </DataTable>
      </div>
      </div>      <Dialog
        header="Batch Booking"
        visible={batchVisible}
        style={{ width: '50vw' }}
        onHide={() => { setBatchVisible(false); setBatchWeekdays([]); setBatchStartDate(null); setBatchEndDate(null); setEstimatedOccurrences(null); setBatchStartTime(null); setBatchEndTime(null); }}
        modal
        footer={(
          <div>
            <Button label="Cancel" icon="pi pi-times" onClick={() => setBatchVisible(false)} className="p-button-text" style={{color: 'var(--brand-color)'}} />
            <Button label="Create Batch" icon="pi pi-check" onClick={async () => {
              // basic validation
              if (!batchStartDate || !batchEndDate || !batchWeekdays.length || !selectedUser || !selectedBookingAccount || !batchStartTime || !batchEndTime) {
                toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Please fill all batch fields', life: 3000 });
                return;
              }

              // build list of dates between start and end matching weekdays
              const start = new Date(batchStartDate);
              const end = new Date(batchEndDate);
              const weekdayMap: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
              const selectedDays = batchWeekdays.map(w => weekdayMap[w]);
              const dates: string[] = [];
              for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                if (selectedDays.includes(d.getDay())) {
                  dates.push(new Date(d).toISOString().split('T')[0]);
                }
              }

              if (dates.length === 0) {
                toast.current?.show({ severity: 'warn', summary: 'No Dates', detail: 'No matching weekdays in range', life: 3000 });
                return;
              }

              // create bookings sequentially
              try {
                for (const dt of dates) {
                  const formatTime = (dateVal: Date) => dateVal.toTimeString().split(' ')[0];
                  const body = { userId: selectedUser.id, bookingAccountId: selectedBookingAccount.id, date: dt, startTime: formatTime(batchStartTime), endTime: formatTime(batchEndTime), comment };
                  const res = await fetch('/api/time-bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.error || 'Batch create failed');
                  }
                }

                toast.current?.show({ severity: 'success', summary: 'Batch Created', detail: `Created ${dates.length} bookings`, life: 3000 });
                setBatchVisible(false);
                fetchTimeBookings();
              } catch (err) {
                console.error('Batch create error', err);
                toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to create batch bookings', life: 3000 });
              }
            }} style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}} />
          </div>
        )}
      >
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="batchUser">User</label>
            <Dropdown
              id="batchUser"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.value)}
              options={users}
              optionLabel="name"
              placeholder="Select User"
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="batchBookingAccount">Booking Account</label>
            <Dropdown
              id="batchBookingAccount"
              value={selectedBookingAccount}
              onChange={(e) => setSelectedBookingAccount(e.value)}
              options={bookingAccounts}
              optionLabel="name"
              placeholder="Select Booking Account"
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label>Start Date</label>
              <Calendar value={batchStartDate} onChange={(e: any) => {
                const startDate = e?.value ?? null;
                setBatchStartDate(startDate);
                if (startDate && batchEndDate) {
                  // Calculate weekdays in range
                  const weekdays = new Set<string>();
                  const weekdayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
                  const end = new Date(batchEndDate);
                  for (let d = new Date(startDate); d <= end; d.setDate(d.getDate() + 1)) {
                    weekdays.add(weekdayNames[d.getDay()]);
                  }
                  setBatchWeekdays(Array.from(weekdays));
                }
              }} dateFormat="yy-mm-dd" className="w-full" />
            </div>
            <div className="flex flex-col gap-2">
              <label>End Date</label>
              <Calendar value={batchEndDate} onChange={(e: any) => {
                const endDate = e?.value ?? null;
                setBatchEndDate(endDate);
                if (batchStartDate && endDate) {
                  // Calculate weekdays in range
                  const weekdays = new Set<string>();
                  const weekdayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
                  for (let d = new Date(batchStartDate); d <= endDate; d.setDate(d.getDate() + 1)) {
                    weekdays.add(weekdayNames[d.getDay()]);
                  }
                  setBatchWeekdays(Array.from(weekdays));
                }
              }} dateFormat="yy-mm-dd" className="w-full" />
            </div>
          </div>

          <div>
            <label>Selected Weekdays</label>
            <div className="flex gap-3 flex-wrap mt-2">
              {['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(d => (
                <div key={d} className="flex items-center gap-2">
                  <Checkbox 
                    inputId={d} 
                    checked={batchWeekdays.includes(d)} 
                    onChange={(e) => {
                      if (e.checked) setBatchWeekdays(prev => [...prev, d]); 
                      else setBatchWeekdays(prev => prev.filter(x => x !== d));
                    }}
                  />
                  <label htmlFor={d} className="capitalize">{d}</label>
                </div>
              ))}
            </div>
            <p className="text-sm text-gray-600 mt-1">
              Weekdays are automatically selected based on your date range. You can modify the selection manually.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label>Start Time</label>
              <Calendar value={batchStartTime} onChange={(e: any) => setBatchStartTime(e?.value ?? null)} timeOnly hourFormat="24" className="w-full" />
            </div>
            <div className="flex flex-col gap-2">
              <label>End Time</label>
              <Calendar value={batchEndTime} onChange={(e: any) => setBatchEndTime(e?.value ?? null)} timeOnly hourFormat="24" className="w-full" />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label>Estimated number of occurrences (optional)</label>
            <InputNumber value={estimatedOccurrences} onValueChange={(e: any) => setEstimatedOccurrences(e?.value ?? null)} min={1} showButtons className="w-full" />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="batchComment">Comment</label>
            <InputTextarea
              id="batchComment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="w-full"
              placeholder="Add a comment for all batch bookings"
            />
          </div>
          {(() => {
            const summary = computeBatchSummary();
            if (!summary) return null;
            const diff = summary.avgHoursPerWeek - 40;
            return (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <h3 className="text-sm font-semibold mb-2">Batch Summary</h3>
                <p className="text-sm">Total days: {summary.totalDays}</p>
                <p className="text-sm">Total hours: {summary.totalHours.toFixed(2)} h</p>
                <p className="text-sm">Weeks (approx): {summary.weeks}</p>
                <p className="text-sm">Avg hours/week: {summary.avgHoursPerWeek.toFixed(2)} h</p>
                {diff > 0 ? (
                  <p className="text-sm text-red-600">Estimated overtime vs 40h/week: {diff.toFixed(2)} h/week</p>
                ) : diff < 0 ? (
                  <p className="text-sm text-blue-600">Estimated undertime vs 40h/week: {Math.abs(diff).toFixed(2)} h/week</p>
                ) : (
                  <p className="text-sm text-green-600">Matches standard 40h/week</p>
                )}
              </div>
            );
          })()}
        </div>
      </Dialog>

      <Dialog 
        header="Add Time Booking" 
        visible={visible} 
        style={{ width: '50vw' }} 
        onHide={() => {
          setVisible(false);
          resetForm();
        }}
        modal
        footer={
          <div>
            <Button 
              label="Cancel" 
              icon="pi pi-times" 
              onClick={() => setVisible(false)} 
              className="p-button-text"
              style={{color: 'var(--brand-color)'}}
            />
            <Button 
              label="Save" 
              icon="pi pi-check" 
              onClick={handleSubmit}
              style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
              autoFocus 
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="user">User</label>
            <Dropdown
              id="user"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.value)}
              options={users}
              optionLabel="name"
              placeholder="Select User"
              className="w-full"
              disabled={!!editingBooking}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="date">Date</label>
            <Calendar
              id="date"
              value={new Date()}
              readOnlyInput
              disabled
              dateFormat="yy-mm-dd"
              className="w-full"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex flex-col gap-2 flex-1">
              <label htmlFor="startTime">Start Time</label>
              <Calendar
                id="startTime"
                value={startTime}
                onChange={(e: any) => {
                  const val: Date | null = e?.value ?? null;
                  setStartTime(val);
                  // If end time is set and is before the new start time, clear it
                  if (endTime && val && endTime < val) {
                    setEndTime(null);
                  }
                }}
                timeOnly
                hourFormat="24"
                className="w-full"
              />
            </div>

            <div className="flex flex-col gap-2 flex-1">
              <label htmlFor="endTime">End Time</label>
              <Calendar
                id="endTime"
                value={endTime}
                onChange={(e: any) => setEndTime(e?.value ?? null)}
                timeOnly
                hourFormat="24"
                className="w-full"
                minDate={startTime || undefined}
              />
            </div>
          </div>
          
          {startTime && endTime && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-semibold mb-2">Working Hours Summary</h3>
              <div className="text-sm space-y-1">
                <p>Total Hours: {getDailyHours(startTime, endTime).toFixed(2)} h</p>
                <p className="text-gray-600">
                  {((endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60)) > 6 ? 
                    `Break required: ${((endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60)) > 9 ? 
                      '45 minutes (ArbZG §4)' : 
                      '30 minutes (ArbZG §4)'}` 
                    : ''
                  }
                </p>
                {/* Overtime / Undertime vs standard 8h */}
                {(() => {
                  const hrs = getDailyHours(startTime, endTime);
                  const diff = hrs - 8;
                  if (diff > 0) return <p className="text-sm text-red-600">Overtime: {diff.toFixed(2)} h above 8h</p>;
                  if (diff < 0) return <p className="text-sm text-blue-600">Undertime: {Math.abs(diff).toFixed(2)} h below 8h</p>;
                  return <p className="text-sm text-green-600">Worked standard 8.00 h</p>;
                })()}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="bookingAccount">Booking Account</label>
            <Dropdown
              id="bookingAccount"
              value={selectedBookingAccount}
              onChange={(e) => setSelectedBookingAccount(e.value)}
              options={bookingAccounts}
              optionLabel="name"
              placeholder="Select Booking Account"
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="comment">Comment</label>
            <InputTextarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="w-full"
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}