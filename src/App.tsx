import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ToastContainer';
import { TransactionModal } from './components/TransactionModal';
import { FinanceProvider } from './context/FinanceContext';
import { BackupModule } from './modules/BackupModule';
import { BankAccountsModule } from './modules/BankAccountsModule';
import { BudgetModule } from './modules/BudgetModule';
import { CategoriesModule } from './modules/CategoriesModule';
import { CreditCardsModule } from './modules/CreditCardsModule';
import { Dashboard } from './modules/Dashboard';
import { InvestmentsModule } from './modules/InvestmentsModule';
import { LoansModule } from './modules/LoansModule';
import { PaymentMethodsModule } from './modules/PaymentMethodsModule';
import { RecurringModule } from './modules/RecurringModule';
import { ReportsModule } from './modules/ReportsModule';
import { SettingsModule } from './modules/SettingsModule';
import { TransactionsModule } from './modules/TransactionsModule';
import type { NavigationTab, Transaction, TransactionType } from './types/finance';

function AppShell() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const openAddModal = (type: TransactionType) => {
    setEditingTx(null);
    setModalType(type);
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalType(tx.type);
    setModalOpen(true);
  };

  return (
    <>
      <Layout activeTab={activeTab} onSelectTab={setActiveTab} onQuickAdd={openAddModal}>
        {activeTab === 'dashboard' && <Dashboard onNavigate={setActiveTab} />}
        {activeTab === 'transactions' && (
          <TransactionsModule mode="all" onAdd={openAddModal} onEdit={openEditModal} />
        )}
        {activeTab === 'income' && (
          <TransactionsModule mode="income" onAdd={openAddModal} onEdit={openEditModal} />
        )}
        {activeTab === 'expenses' && (
          <TransactionsModule mode="expense" onAdd={openAddModal} onEdit={openEditModal} />
        )}
        {activeTab === 'categories' && <CategoriesModule />}
        {activeTab === 'budget' && <BudgetModule />}
        {activeTab === 'recurring' && <RecurringModule />}
        {activeTab === 'bank-accounts' && <BankAccountsModule />}
        {activeTab === 'loans' && <LoansModule />}
        {activeTab === 'credit-cards' && <CreditCardsModule />}
        {activeTab === 'investments' && <InvestmentsModule />}
        {activeTab === 'reports' && <ReportsModule />}
        {activeTab === 'payment-methods' && <PaymentMethodsModule />}
        {activeTab === 'backup' && <BackupModule />}
        {activeTab === 'settings' && <SettingsModule onNavigate={setActiveTab} />}
      </Layout>

      <TransactionModal
        open={modalOpen}
        initialType={modalType}
        editingTransaction={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />

      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <AppShell />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
