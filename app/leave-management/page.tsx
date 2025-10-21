'use client';

import { useEffect, useState, useRef } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { InputTextarea } from 'primereact/inputtextarea';
import { Toast } from 'primereact/toast';
import Header from '../components/Header';

interface LeaveRequest {
  id: number;
  user_id: number;
  user_name: string;
  start_date: string;
  end_date: string;
  leave_type: string;
  status: string;
  comment: string;
}

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

const leaveTypes = [
  { label: 'Annual leave', value: 'vacation' },
  { label: 'Sick Leave', value: 'sick' },
  { label: 'Special Leave ( Vacation)', value: 'special' }
];

export default function LeaveManagementPage() {
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [visible, setVisible] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectedType, setSelectedType] = useState(null);
  const [comment, setComment] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const toast = useRef<Toast>(null);
  const [balance, setBalance] = useState({
    vacation_total: 20,
    vacation_used: 0,
    special_total: 5,
    special_used: 0
  });

  useEffect(() => {
    // Fetch users
    fetch('/api/users')
      .then(res => res.json())
      .then(data => setUsers(data.users));

    // Fetch leave requests
    fetchLeaveRequests();

    // Fetch leave balances
    fetch('/api/leave-balances')
      .then(res => res.json())
      .then(data => {
        console.log('Leave balances:', data);
        if (data && data.length > 0) {
          setBalance(data[0]);
        }
      })
      .catch(error => {
        console.error('Error fetching leave balances:', error);
      });
  }, []);

  const fetchLeaveRequests = () => {
    fetch('/api/leave-requests')
      .then(res => res.json())
      .then(data => {
        console.log('Leave requests:', data);
        setLeaveRequests(Array.isArray(data) ? data : []);
      })
      .catch(error => {
        console.error('Error fetching leave requests:', error);
        toast.current?.show({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to fetch leave requests'
        });
      });
  };

  const handleSubmit = async () => {
    if (!startDate || !endDate || !selectedType || !selectedUser) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'Please fill in all required fields',
        life: 3000
      });
      return;
    }

    // Calculate number of days
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Validate leave balance
    if (selectedType === 'vacation' && days > (balance.vacation_total - balance.vacation_used)) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'Insufficient vacation days remaining',
        life: 3000
      });
      return;
    }

    if (selectedType === 'special' && days > (balance.special_total - balance.special_used)) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'Insufficient special leave days remaining',
        life: 3000
      });
      return;
    }

    const request = {
      userId: selectedUser.id,
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      leaveType: selectedType,
      comment
    };

    try {
      const response = await fetch('/api/leave-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error('Failed to submit leave request');
      }

      toast.current?.show({
        severity: 'success',
        summary: 'Success',
        detail: 'Leave request submitted successfully',
        life: 3000
      });

      setVisible(false);
      resetForm();
      fetchLeaveRequests(); // Refresh the list
    } catch (error) {
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: 'Failed to submit leave request',
        life: 3000
      });
    }
  };

  const resetForm = () => {
    setStartDate(null);
    setEndDate(null);
    setSelectedType(null);
    setComment('');
    setSelectedUser(null);
  };

  const statusTemplate = (rowData: LeaveRequest) => {
    const getStatusColor = (status: string) => {
      switch (status.toLowerCase()) {
        case 'approved': return 'bg-green-100 text-green-700';
        case 'pending': return 'bg-yellow-100 text-yellow-700';
        case 'rejected': return 'bg-red-100 text-red-700';
        default: return 'bg-gray-100 text-gray-700';
      }
    };

    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(rowData.status)}`}>
        {rowData.status}
      </span>
    );
  };

  return (
    <div>
      <Toast ref={toast} />
      
      <Header 
        title="Leave Management"
        subtitle="Request and manage leave applications"
        currentPage="leave-management"
        onAddClick={() => setVisible(true)}
      />

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-semibold mb-4">Leave Balance</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-blue-700">Annual leave</h3>
              <p className="text-3xl font-bold text-blue-800">{balance.vacation_total - balance.vacation_used} days</p>
              <p className="text-sm text-blue-600">of {balance.vacation_total} days</p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-green-700">Sick Leave</h3>
              <p className="text-3xl font-bold text-green-800">30 days</p>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-purple-700">Special Leave ( Vacation)</h3>
              <p className="text-3xl font-bold text-purple-800">{balance.special_total - balance.special_used} days</p>
              <p className="text-sm text-purple-600">of {balance.special_total} days</p>
            </div>
          </div>
        </div>

        <DataTable 
          value={leaveRequests} 
          stripedRows 
          paginator 
          rows={10}
          tableStyle={{ minWidth: '50rem' }}
          className="shadow-md rounded-lg overflow-hidden"
        >
          <Column field="start_date" header="Start Date" />
          <Column field="end_date" header="End Date" />
          <Column field="leave_type" header="Leave Type" />
          <Column field="user_name" header="Employee" />
          <Column field="status" header="Status" body={statusTemplate} />
          <Column field="comment" header="Comment" />
        </DataTable>
      </div>

      <Dialog 
        header="Request Leave" 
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
              label="Submit" 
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
            <label htmlFor="user">Employee</label>
            <Dropdown
              id="user"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.value)}
              options={users}
              optionLabel="name"
              placeholder="Select Employee"
              className="w-full"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex flex-col gap-2 flex-1">
              <label htmlFor="startDate">Start Date</label>
              <Calendar
                id="startDate"
                value={startDate}
                onChange={(e: any) => {
                  const val: Date | null = e?.value ?? null;
                  setStartDate(val);
                  // Reset end date if it's before new start date
                  if (endDate && val && endDate < val) {
                    setEndDate(null);
                  }
                }}
                dateFormat="yy-mm-dd"
                className="w-full"
                minDate={new Date()} // Can't select past dates
                showIcon
                required
              />
            </div>

            <div className="flex flex-col gap-2 flex-1">
              <label htmlFor="endDate">End Date</label>
              <Calendar
                id="endDate"
                value={endDate}
                onChange={(e: any) => setEndDate(e?.value ?? null)}
                dateFormat="yy-mm-dd"
                className="w-full"
                minDate={startDate || new Date()}
                showIcon
                required
              />
            </div>
          </div>
          {startDate && endDate && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">
                Duration: {Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1} day(s)
              </p>
              {selectedType === 'vacation' && (
                <p className="text-sm text-blue-600">
                  Remaining vacation days: {balance.vacation_total - balance.vacation_used}
                </p>
              )}
              {selectedType === 'special' && (
                <p className="text-sm text-purple-600">
                  Remaining special leave days: {balance.special_total - balance.special_used}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="leaveType">Leave Type</label>
            <Dropdown
              id="leaveType"
              value={selectedType}
              onChange={(e) => setSelectedType(e.value)}
              options={leaveTypes}
              placeholder="Select Leave Type"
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