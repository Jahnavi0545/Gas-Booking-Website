// src/pages/Addresses.jsx - Manage Delivery Addresses

import { useState, useEffect } from 'react';
import { addressesAPI } from '../services/api';

function Addresses() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    address_line: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    address_type: 'home',
    is_default: false,
  });

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    try {
      const response = await addressesAPI.getAll();
      setAddresses(response.data.addresses);
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to load addresses');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await addressesAPI.update(editingId, formData);
        alert('Address updated successfully!');
      } else {
        await addressesAPI.add(formData);
        alert('Address added successfully!');
      }

      // Reset form
      setFormData({
        address_line: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        address_type: 'home',
        is_default: false,
      });
      setShowForm(false);
      setEditingId(null);
      fetchAddresses();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to save address');
    }
  };

  const handleEdit = (address) => {
    setFormData({
      address_line: address.address_line,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      landmark: address.landmark || '',
      address_type: address.address_type,
      is_default: address.is_default,
    });
    setEditingId(address.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this address?')) return;

    try {
      await addressesAPI.delete(id);
      alert('Address deleted successfully!');
      fetchAddresses();
    } catch (error) {
      alert('Failed to delete address');
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await addressesAPI.setDefault(id);
      alert('Default address updated!');
      fetchAddresses();
    } catch (error) {
      alert('Failed to set default address');
    }
  };

  if (loading) {
    return <div style={styles.loading}>Loading addresses...</div>;
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>📍 My Addresses</h1>
        <button
          onClick={() => {
            setShowForm(true);
            setEditingId(null);
            setFormData({
              address_line: '',
              city: '',
              state: '',
              pincode: '',
              landmark: '',
              address_type: 'home',
              is_default: false,
            });
          }}
          style={styles.addBtn}
        >
          + Add New Address
        </button>
      </div>

      {/* Address List */}
      {addresses.length === 0 ? (
        <div style={styles.empty}>
          <p>No addresses saved yet.</p>
          <p>Add your first delivery address to place orders!</p>
        </div>
      ) : (
        <div style={styles.addressList}>
          {addresses.map((address) => (
            <div key={address.id} style={styles.addressCard}>
              {address.is_default && (
                <div style={styles.defaultBadge}>DEFAULT</div>
              )}

              <div style={styles.addressType}>
                {address.address_type === 'home' ? '🏠' : address.address_type === 'office' ? '🏢' : '📍'}{' '}
                {address.address_type.toUpperCase()}
              </div>

              <p style={styles.addressLine}>{address.address_line}</p>
              {address.landmark && (
                <p style={styles.landmark}>Landmark: {address.landmark}</p>
              )}
              <p style={styles.location}>
                {address.city}, {address.state} - {address.pincode}
              </p>

              <div style={styles.addressActions}>
                {!address.is_default && (
                  <button
                    onClick={() => handleSetDefault(address.id)}
                    style={styles.defaultBtn}
                  >
                    Set as Default
                  </button>
                )}
                <button
                  onClick={() => handleEdit(address)}
                  style={styles.editBtn}
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(address.id)}
                  style={styles.deleteBtn}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div style={styles.modal} onClick={() => setShowForm(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>{editingId ? 'Edit Address' : 'Add New Address'}</h2>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.formGroup}>
                <label>Address Type:</label>
                <select
                  value={formData.address_type}
                  onChange={(e) =>
                    setFormData({ ...formData, address_type: e.target.value })
                  }
                  style={styles.input}
                >
                  <option value="home">Home</option>
                  <option value="office">Office</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div style={styles.formGroup}>
                <label>Complete Address:*</label>
                <textarea
                  value={formData.address_line}
                  onChange={(e) =>
                    setFormData({ ...formData, address_line: e.target.value })
                  }
                  placeholder="House no, Building, Street, Area"
                  required
                  style={{ ...styles.input, minHeight: '80px' }}
                />
              </div>

              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label>City:*</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) =>
                      setFormData({ ...formData, city: e.target.value })
                    }
                    placeholder="Bangalore"
                    required
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>State:*</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    placeholder="Karnataka"
                    required
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label>Pincode:*</label>
                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={(e) =>
                      setFormData({ ...formData, pincode: e.target.value })
                    }
                    placeholder="560001"
                    pattern="[0-9]{6}"
                    required
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>Landmark:</label>
                  <input
                    type="text"
                    value={formData.landmark}
                    onChange={(e) =>
                      setFormData({ ...formData, landmark: e.target.value })
                    }
                    placeholder="Near Central Mall"
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.checkboxGroup}>
                <input
                  type="checkbox"
                  id="is_default"
                  checked={formData.is_default}
                  onChange={(e) =>
                    setFormData({ ...formData, is_default: e.target.checked })
                  }
                />
                <label htmlFor="is_default">Set as default address</label>
              </div>

              <div style={styles.buttonGroup}>
                <button type="submit" style={styles.submitBtn}>
                  {editingId ? 'Update Address' : 'Add Address'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '1000px',
    margin: '0 auto',
    padding: '2rem',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem',
  },
  title: {
    fontSize: '2rem',
    color: '#1f2937',
  },
  addBtn: {
    padding: '0.75rem 1.5rem',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: 'bold',
  },
  loading: {
    textAlign: 'center',
    padding: '3rem',
    fontSize: '1.25rem',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem',
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  addressList: {
    display: 'grid',
    gap: '1.5rem',
  },
  addressCard: {
    backgroundColor: 'white',
    padding: '1.5rem',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    position: 'relative',
  },
  defaultBadge: {
    position: 'absolute',
    top: '1rem',
    right: '1rem',
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  },
  addressType: {
    fontSize: '0.875rem',
    color: '#6b7280',
    marginBottom: '0.5rem',
    fontWeight: 'bold',
  },
  addressLine: {
    fontSize: '1rem',
    color: '#1f2937',
    marginBottom: '0.5rem',
  },
  landmark: {
    fontSize: '0.875rem',
    color: '#6b7280',
    marginBottom: '0.25rem',
  },
  location: {
    fontSize: '0.875rem',
    color: '#6b7280',
    marginBottom: '1rem',
  },
  addressActions: {
    display: 'flex',
    gap: '0.75rem',
  },
  defaultBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
  },
  editBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#3b82f6',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
  },
  deleteBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
  },
  modal: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '8px',
    maxWidth: '600px',
    width: '90%',
    maxHeight: '90vh',
    overflow: 'auto',
  },
  form: {
    marginTop: '1.5rem',
  },
  formGroup: {
    marginBottom: '1rem',
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
    marginBottom: '1rem',
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '1rem',
  },
  checkboxGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1.5rem',
  },
  buttonGroup: {
    display: 'flex',
    gap: '1rem',
  },
  submitBtn: {
    flex: 1,
    padding: '0.75rem',
    backgroundColor: '#059669',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  cancelBtn: {
    flex: 1,
    padding: '0.75rem',
    backgroundColor: '#6b7280',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
};

export default Addresses;