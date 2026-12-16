import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../lib/store'
import { useAuthStore } from '../lib/store'
import api from '../lib/api'
import { useState } from 'react'
import { formatPrice } from '../lib/format'

export default function Cart() {
  const { items, removeItem, updateQuantity, clearCart, total } = useCartStore()
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleOrder() {
    if (!user) {
      navigate('/connexion')
      return
    }
    setLoading(true)
    try {
      await api.post('/orders', {
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      })
      clearCart()
      setSuccess(true)
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de la commande')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 bg-rose rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-3xl mb-3">Commande confirmée !</h1>
        <p className="text-soft mb-6">Merci pour votre commande. Les professionnelles vous contacteront pour la livraison.</p>
        <button onClick={() => navigate('/boutique')} className="btn-primary">
          Continuer mes achats
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl mb-3">Votre panier est vide</h1>
        <p className="text-soft mb-6">Découvrez nos produits et ajoutez-en à votre panier.</p>
        <button onClick={() => navigate('/boutique')} className="btn-primary">
          Explorer la boutique
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-3xl md:text-4xl mb-8">Mon panier</h1>

      <div className="space-y-4 mb-8">
        {items.map((item) => (
          <div key={item.product.id} className="card p-4 flex flex-wrap sm:flex-nowrap gap-4 items-center">
            <div className="w-16 h-16 rounded-xl bg-fog flex-shrink-0 overflow-hidden">
              {item.product.photoUrl && (
                <img src={item.product.photoUrl} alt={item.product.name} className="w-full h-full object-cover" />
              )}
            </div>
            <div className="flex-1 basis-[60%] sm:basis-0 min-w-0">
              <p className="font-medium text-sm">{item.product.name}</p>
              <p className="text-xs text-soft">{formatPrice(item.product.price)} / unité</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                className="w-7 h-7 rounded-full border border-line flex items-center justify-center text-sm hover:border-taupe"
              >
                −
              </button>
              <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
              <button
                onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                disabled={item.quantity >= item.product.stock}
                className="w-7 h-7 rounded-full border border-line flex items-center justify-center text-sm hover:border-taupe disabled:opacity-40"
              >
                +
              </button>
            </div>
            <p className="font-semibold text-lg min-w-[4rem] text-right ml-auto whitespace-nowrap">
              {formatPrice(item.product.price * item.quantity)}
            </p>
            <button onClick={() => removeItem(item.product.id)} aria-label={`Retirer ${item.product.name}`} className="p-2 text-red-400 hover:text-red-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      <div className="card p-6">
        <div className="flex justify-between items-center mb-4 pb-4 border-b border-line">
          <span className="font-medium">Total</span>
          <span className="text-2xl font-semibold">{formatPrice(total())}</span>
        </div>
        <button onClick={handleOrder} disabled={loading} className="btn-primary w-full py-3">
          {loading ? 'Commande en cours...' : 'Passer la commande'}
        </button>
        {!user && (
          <p className="text-xs text-center text-soft mt-3">
            Vous devrez vous connecter pour finaliser la commande.
          </p>
        )}
      </div>
    </div>
  )
}
