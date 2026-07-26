import type { Transaction } from './types'

type TransactionsTableProps = {
  transactions: Transaction[]
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
  return (
    <section className="panel panel--table" id="history" aria-labelledby="history-title">
      <div className="panel__title-row">
        <h2 id="history-title">Recent transactions</h2>
        <a href="#history">View all history</a>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date &amp; time</th>
              <th>Action</th>
              <th>User</th>
              <th>Change</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 && <tr><td colSpan={5}>No stock transactions yet. Product movements will appear here automatically.</td></tr>}
            {transactions.map((transaction) => (
              <tr key={`${transaction.dateTime}-${transaction.action}`}>
                <td>{transaction.dateTime}</td>
                <td>{transaction.action}</td>
                <td>
                  <span className="avatar">{transaction.userInitials}</span>
                  {transaction.userName}
                </td>
                <td className={transaction.variant === 'up' ? 'positive' : 'negative'}>
                  {transaction.change}
                </td>
                <td>
                  <strong>{transaction.balance}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
