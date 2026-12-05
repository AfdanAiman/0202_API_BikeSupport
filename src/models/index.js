const sequelize = require('../config/database');
const User = require('./User');
const Category = require('./Category');
const Product = require('./Product');
const ProductAttribute = require('./ProductAttribute');
const Order = require('./Order');
const OrderItem = require('./OrderItem');
const StockMovement = require('./StockMovement');

// 1. categories (1) -> (0..*) products
Category.hasMany(Product, {
  foreignKey: 'category_id',
  as: 'products',
  onDelete: 'RESTRICT',
});
Product.belongsTo(Category, {
  foreignKey: 'category_id',
  as: 'category',
});

// 2. products (1) -> (0..*) product_attributes
Product.hasMany(ProductAttribute, {
  foreignKey: 'product_id',
  as: 'attributes',
  onDelete: 'CASCADE',
});
ProductAttribute.belongsTo(Product, {
  foreignKey: 'product_id',
  as: 'product',
});

// 3. products (1) -> (0..*) stock_movements
Product.hasMany(StockMovement, {
  foreignKey: 'product_id',
  as: 'stock_movements',
  onDelete: 'CASCADE',
});
StockMovement.belongsTo(Product, {
  foreignKey: 'product_id',
  as: 'product',
});

// 4. users (1) -> (0..*) orders
User.hasMany(Order, {
  foreignKey: 'user_id',
  as: 'orders',
  onDelete: 'RESTRICT',
});
Order.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user',
});

// 5. orders (1) -> (1..*) order_items
Order.hasMany(OrderItem, {
  foreignKey: 'order_id',
  as: 'items',
  onDelete: 'CASCADE',
});
OrderItem.belongsTo(Order, {
  foreignKey: 'order_id',
  as: 'order',
});

// 6. products (1) -> (0..*) order_items
Product.hasMany(OrderItem, {
  foreignKey: 'product_id',
  as: 'order_items',
  onDelete: 'RESTRICT',
});
OrderItem.belongsTo(Product, {
  foreignKey: 'product_id',
  as: 'product',
});

module.exports = {
  sequelize,
  User,
  Category,
  Product,
  ProductAttribute,
  Order,
  OrderItem,
  StockMovement,
};