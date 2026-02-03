import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const main = async () => {
  console.log('Seeding database...');

  // Create test user
  const passwordHash = await bcrypt.hash('password123', 10);

  const user = await prisma.user.upsert({
    where: { email: 'demo@canopy.com' },
    update: {},
    create: {
      id: 'user_demo123',
      email: 'demo@canopy.com',
      passwordHash,
      firstName: 'Demo',
      lastName: 'User',
      isActive: true,
      emailVerified: true,
    },
  });
  console.log('Created user:', user.email);

  // Create firm
  const firm = await prisma.firm.upsert({
    where: { slug: 'acme-accounting' },
    update: {},
    create: {
      id: 'firm_acme123',
      name: 'Acme Accounting',
      slug: 'acme-accounting',
      email: 'contact@acme-accounting.com',
      phone: '(555) 123-4567',
      addressStreet1: '123 Main Street',
      addressCity: 'San Francisco',
      addressState: 'CA',
      addressPostalCode: '94102',
      addressCountry: 'US',
      timezone: 'America/Los_Angeles',
      defaultHourlyRate: 175,
      subscription: 'professional',
    },
  });
  console.log('Created firm:', firm.name);

  // Link user to firm as owner
  const firmUser = await prisma.firmUser.upsert({
    where: { firmId_userId: { firmId: firm.id, userId: user.id } },
    update: {},
    create: {
      id: 'fu_demo123',
      firmId: firm.id,
      userId: user.id,
      role: 'owner',
      title: 'Managing Partner',
      hourlyRate: 250,
      isOwner: true,
      permissions: [
        'clients:read', 'clients:write', 'clients:delete',
        'documents:read', 'documents:write', 'documents:delete',
        'tasks:read', 'tasks:write', 'tasks:delete', 'tasks:assign',
        'time:read', 'time:write', 'time:approve',
        'billing:read', 'billing:write', 'billing:delete',
        'payments:read', 'payments:process',
        'reports:read', 'reports:export',
        'analytics:read', 'analytics:export',
        'settings:read', 'settings:write',
        'users:read', 'users:write', 'users:delete',
      ],
      joinedAt: new Date(),
    },
  });
  console.log('Linked user to firm as owner');

  // Create additional team members
  const teamMembers = [
    { email: 'sarah@acme-accounting.com', firstName: 'Sarah', lastName: 'Johnson', role: 'admin', title: 'Senior Accountant', rate: 175 },
    { email: 'mike@acme-accounting.com', firstName: 'Mike', lastName: 'Chen', role: 'manager', title: 'Tax Manager', rate: 150 },
    { email: 'lisa@acme-accounting.com', firstName: 'Lisa', lastName: 'Williams', role: 'staff', title: 'Staff Accountant', rate: 100 },
  ];

  for (const member of teamMembers) {
    const memberUser = await prisma.user.upsert({
      where: { email: member.email },
      update: {},
      create: {
        email: member.email,
        passwordHash,
        firstName: member.firstName,
        lastName: member.lastName,
        isActive: true,
        emailVerified: true,
      },
    });

    await prisma.firmUser.upsert({
      where: { firmId_userId: { firmId: firm.id, userId: memberUser.id } },
      update: {},
      create: {
        firmId: firm.id,
        userId: memberUser.id,
        role: member.role,
        title: member.title,
        hourlyRate: member.rate,
        isOwner: false,
        permissions: ['clients:read', 'documents:read', 'tasks:read', 'tasks:write', 'time:read', 'time:write'],
        joinedAt: new Date(),
      },
    });
    console.log('Created team member:', member.email);
  }

  // Create clients
  const clients = [
    { id: 'cli_techstart', name: 'TechStart Inc.', email: 'cfo@techstart.com', type: 'business' },
    { id: 'cli_greengardens', name: 'Green Gardens LLC', email: 'owner@greengardens.com', type: 'business' },
    { id: 'cli_smithfamily', name: 'Smith Family Trust', email: 'john.smith@email.com', type: 'individual' },
    { id: 'cli_downtown', name: 'Downtown Dental', email: 'admin@downtowndental.com', type: 'business' },
    { id: 'cli_riverside', name: 'Riverside Restaurant Group', email: 'accounting@riverside.com', type: 'business' },
  ];

  const createdClients: any[] = [];
  for (const client of clients) {
    const existing = await prisma.client.findUnique({ where: { id: client.id } });
    if (existing) {
      createdClients.push(existing);
      console.log('Client already exists:', client.name);
    } else {
      const created = await prisma.client.create({
        data: {
          id: client.id,
          firmId: firm.id,
          name: client.name,
          email: client.email,
          type: client.type,
          status: 'active',
        },
      });
      createdClients.push(created);
      console.log('Created client:', client.name);
    }
  }

  // Create folders
  const folders = [
    { name: 'Tax Returns', path: '/Tax Returns' },
    { name: 'Financial Statements', path: '/Financial Statements' },
    { name: 'Contracts', path: '/Contracts' },
  ];

  for (const folder of folders) {
    await prisma.folder.upsert({
      where: { firmId_path: { firmId: firm.id, path: folder.path } },
      update: {},
      create: {
        firmId: firm.id,
        name: folder.name,
        path: folder.path,
        createdById: firmUser.id,
      },
    });
    console.log('Created folder:', folder.name);
  }

  // Create tasks
  const tasks = [
    { title: 'Prepare Q4 Tax Estimates', status: 'in_progress', priority: 'high', clientIdx: 0 },
    { title: 'Review Financial Statements', status: 'pending', priority: 'medium', clientIdx: 1 },
    { title: 'Annual Tax Return - 2024', status: 'pending', priority: 'high', clientIdx: 2 },
    { title: 'Bookkeeping Reconciliation', status: 'completed', priority: 'low', clientIdx: 3 },
    { title: 'Payroll Setup', status: 'in_progress', priority: 'medium', clientIdx: 4 },
    { title: 'Quarterly Sales Tax Filing', status: 'pending', priority: 'urgent', clientIdx: 0 },
  ];

  for (const task of tasks) {
    await prisma.task.create({
      data: {
        firm: { connect: { id: firm.id } },
        title: task.title,
        description: `Task description for: ${task.title}`,
        status: task.status,
        priority: task.priority,
        client: { connect: { id: createdClients[task.clientIdx].id } },
        assignee: { connect: { id: firmUser.id } },
        createdBy: { connect: { id: firmUser.id } },
        dueDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000),
        estimatedMinutes: Math.floor(Math.random() * 480) + 60,
      },
    });
    console.log('Created task:', task.title);
  }

  // Create time entries
  const descriptions = [
    'Tax preparation and research',
    'Client meeting',
    'Financial statement review',
    'Document preparation',
    'Email correspondence',
  ];

  for (let i = 0; i < 20; i++) {
    const daysAgo = Math.floor(Math.random() * 30);
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    await prisma.timeEntry.create({
      data: {
        firmId: firm.id,
        userId: firmUser.id,
        clientId: createdClients[Math.floor(Math.random() * createdClients.length)].id,
        description: descriptions[Math.floor(Math.random() * descriptions.length)],
        date,
        durationMinutes: Math.floor(Math.random() * 180) + 30,
        hourlyRate: 175,
        billable: Math.random() > 0.2,
        billed: false,
      },
    });
  }
  console.log('Created 20 time entries');

  // Create invoices
  for (let i = 0; i < 5; i++) {
    const client = createdClients[i];
    const subtotal = Math.floor(Math.random() * 5000) + 500;
    const tax = subtotal * 0.0875;
    const total = subtotal + tax;
    const status = ['draft', 'sent', 'paid', 'overdue', 'partial'][Math.floor(Math.random() * 5)];

    const quantity = Math.floor(Math.random() * 20) + 1;
    const invoiceNumber = `INV-${1001 + i}`;
    const existingInvoice = await prisma.invoice.findUnique({
      where: { firmId_invoiceNumber: { firmId: firm.id, invoiceNumber } },
    });
    if (existingInvoice) {
      console.log('Invoice already exists:', invoiceNumber);
    } else {
      await prisma.invoice.create({
        data: {
          firm: { connect: { id: firm.id } },
          client: { connect: { id: client.id } },
          createdBy: { connect: { id: firmUser.id } },
          invoiceNumber,
          status,
          issueDate: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000),
          lineItems: [
            { description: 'Professional Services', quantity, unitPrice: 175, amount: subtotal },
          ],
          subtotal,
          taxRate: 8.75,
          taxAmount: tax,
          total,
          amountPaid: status === 'paid' ? total : status === 'partial' ? total * 0.5 : 0,
          amountDue: status === 'paid' ? 0 : status === 'partial' ? total * 0.5 : total,
        },
      });
      console.log('Created invoice:', invoiceNumber);
    }
  }

  // Create task template
  const existingTemplate = await prisma.taskTemplate.findFirst({
    where: { firmId: firm.id, name: 'Tax Return Workflow' },
  });
  if (!existingTemplate) {
    await prisma.taskTemplate.create({
      data: {
        firmId: firm.id,
        name: 'Tax Return Workflow',
        description: 'Standard workflow for individual tax returns',
        category: 'Tax',
        tasks: [
          { title: 'Gather client documents', offsetDays: 0, priority: 'high' },
          { title: 'Review prior year return', offsetDays: 1, priority: 'medium' },
          { title: 'Prepare draft return', offsetDays: 3, priority: 'high' },
          { title: 'Manager review', offsetDays: 5, priority: 'high' },
          { title: 'Client review meeting', offsetDays: 7, priority: 'medium' },
          { title: 'File return', offsetDays: 10, priority: 'urgent' },
        ],
        isActive: true,
        createdById: firmUser.id,
      },
    });
    console.log('Created task template: Tax Return Workflow');
  } else {
    console.log('Task template already exists: Tax Return Workflow');
  }

  // Create notifications
  const notifications = [
    { type: 'task', title: 'Task Due Soon', message: 'Q4 Tax Estimates is due in 2 days' },
    { type: 'invoice', title: 'Payment Received', message: 'TechStart Inc. paid invoice INV-1003' },
    { type: 'document', title: 'Document Uploaded', message: 'New document uploaded by Green Gardens LLC' },
  ];

  for (const notif of notifications) {
    await prisma.notification.create({
      data: {
        firmId: firm.id,
        userId: user.id,
        type: notif.type,
        title: notif.title,
        message: notif.message,
      },
    });
  }
  console.log('Created notifications');

  console.log('\n✅ Database seeded successfully!');
  console.log('\nTest credentials:');
  console.log('  Email: demo@canopy.com');
  console.log('  Password: password123');
};

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
