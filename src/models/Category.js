const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Category = sequelize.define(
  'Category',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    extra_attributes: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  },
  {
    tableName: 'categories',
    timestamps: false,
  }
);

module.exports = Category;