import Image from 'next/image';
import Link from 'next/link';
import { Button } from 'primereact/button';

interface HeaderProps {
  title: string;
  subtitle: string;
  showAddButton?: boolean;
  onAddClick?: () => void;
  currentPage?: 'main' | 'time-bookings' | 'leave-management';
}

export default function Header({ title, subtitle, showAddButton = false, onAddClick, currentPage }: HeaderProps) {
  return (
    <div className="bg-white shadow-lg border-b-4" style={{borderBottomColor: 'var(--brand-color)'}}>
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-6">
            <div className="flex-shrink-0">
              <div className="p-2 rounded-lg shadow-md" style={{backgroundColor: 'var(--brand-color)'}}>
                <Image
                  src="/image.png"
                  alt="Article 26 Hackathon Logo"
                  width={80}
                  height={80}
                  className="rounded-md"
                  priority
                />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-bold" style={{color: 'var(--brand-color)'}}>{title}</h1>
              <p className="text-gray-600 mt-1">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {currentPage === 'main' && (
              <>
                <Link href="/time-bookings">
                  <Button
                    label="Time Bookings"
                    icon="pi pi-clock"
                    outlined
                    style={{borderColor: 'var(--brand-color)', color: 'var(--brand-color)'}}
                  />
                </Link>
                <Link href="/leave-management">
                  <Button
                    label="Leave Management"
                    icon="pi pi-calendar"
                    outlined
                    style={{borderColor: 'var(--brand-color)', color: 'var(--brand-color)'}}
                  />
                </Link>
                <Link href="/api-doc">
                  <Button
                    label="API Docs"
                    icon="pi pi-book"
                    outlined
                    style={{borderColor: 'var(--brand-color)', color: 'var(--brand-color)'}}
                  />
                </Link>

                <Link href="/add-user">
                  <Button
                    label="Add New User"
                    icon="pi pi-user-plus"
                    style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
                  />
                </Link>
              </>
            )}
            {currentPage === 'time-bookings' && onAddClick && (
              <Button 
                label="Add New Booking"
                icon="pi pi-plus"
                onClick={onAddClick}
                style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
              />
            )}
            {currentPage === 'leave-management' && onAddClick && (
              <Button 
                label="Add New Leave"
                icon="pi pi-plus"
                onClick={onAddClick}
                style={{backgroundColor: 'var(--brand-color)', borderColor: 'var(--brand-color)'}}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
